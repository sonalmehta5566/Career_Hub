"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import PageShell from "@/components/PageShell";

import {
  apiFetch,
  getStoredUser,
} from "@/lib/client";

/*
 * =========================================================
 * HELPERS
 * =========================================================
 */

function getUserId(user) {
  return Number(user?.id);
}

function getMessageArray(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data;
  }

  if (Array.isArray(payload?.messages)) {
    return payload.messages;
  }

  if (Array.isArray(payload?.data?.messages)) {
    return payload.data.messages;
  }

  return [];
}

function getSingleMessage(payload) {
  if (!payload) {
    return null;
  }

  if (
    payload?.id &&
    (
      payload?.content !== undefined ||
      payload?.senderId !== undefined
    )
  ) {
    return payload;
  }

  if (
    payload?.data?.id &&
    (
      payload.data.content !== undefined ||
      payload.data.senderId !== undefined
    )
  ) {
    return payload.data;
  }

  if (payload?.message?.id) {
    return payload.message;
  }

  if (payload?.data?.message?.id) {
    return payload.data.message;
  }

  return null;
}

function formatDate(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString();
}

function formatCount(count) {
  return `${count} ${
    count === 1 ? "message" : "messages"
  }`;
}

function getCounterpart(message, userId) {
  if (
    Number(message?.senderId) ===
    Number(userId)
  ) {
    return message?.recipient || null;
  }

  return message?.sender || null;
}

function getInitials(name) {
  if (!name) {
    return "?";
  }

  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 1) {
    return parts[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/*
 * =========================================================
 * SEEKER CONVERSATIONS
 * =========================================================
 */

function groupSeekerConversations(
  messages,
  userId
) {
  const groups = new Map();

  for (const message of messages) {
    const job = message?.job;

    if (!job?.id) {
      continue;
    }

    const counterpart =
      getCounterpart(
        message,
        userId
      );

    if (!counterpart?.id) {
      continue;
    }

    const key =
      `${Number(job.id)}:${Number(
        counterpart.id
      )}`;

    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        jobId: Number(job.id),
        job,
        counterpart,
        messages: [],
        lastMessage: message,
      });
    }

    const group =
      groups.get(key);

    group.messages.push(message);

    if (
      new Date(
        message.createdAt
      ).getTime() >
      new Date(
        group.lastMessage.createdAt
      ).getTime()
    ) {
      group.lastMessage =
        message;
    }
  }

  return Array.from(
    groups.values()
  ).sort(
    (a, b) =>
      new Date(
        b.lastMessage.createdAt
      ).getTime() -
      new Date(
        a.lastMessage.createdAt
      ).getTime()
  );
}

/*
 * =========================================================
 * EMPLOYER DEPARTMENTS
 * =========================================================
 */

function groupEmployerDepartments(
  messages
) {
  const departments =
    new Map();

  for (const message of messages) {
    const job = message?.job;

    if (!job?.id) {
      continue;
    }

    const rawDepartment =
      job?.department ??
      job?.departmentName ??
      message?.jobDepartment ??
      null;

    const department =
      rawDepartment !== null &&
      rawDepartment !== undefined &&
      String(rawDepartment).trim() !== ""
        ? String(rawDepartment)
            .trim()
            .toUpperCase()
        : "OTHER";

    let seeker = null;

    if (
      message?.sender?.role ===
      "SEEKER"
    ) {
      seeker =
        message.sender;
    } else if (
      message?.recipient?.role ===
      "SEEKER"
    ) {
      seeker =
        message.recipient;
    }

    if (!seeker?.id) {
      continue;
    }

    if (!departments.has(department)) {
      departments.set(
        department,
        {
          id: department,
          name: department,

          departmentHeadName:
            job?.departmentHeadName ||
            null,

          jobs: new Map(),
          seekers: new Map(),
          messages: [],
          lastMessage: message,
        }
      );
    }

    const group =
      departments.get(
        department
      );

    group.messages.push(
      message
    );

    if (
      job?.departmentHeadName
    ) {
      group.departmentHeadName =
        job.departmentHeadName;
    }

    const jobId =
      Number(job.id);

    if (
      !group.jobs.has(jobId)
    ) {
      group.jobs.set(
        jobId,
        {
          id: jobId,

          title:
            job?.title ||
            "Untitled Job",

          messages: 0,
        }
      );
    }

    group.jobs.get(
      jobId
    ).messages += 1;

    group.seekers.set(
      Number(seeker.id),
      seeker
    );

    if (
      !group.lastMessage ||
      new Date(
        message.createdAt
      ).getTime() >
        new Date(
          group.lastMessage.createdAt
        ).getTime()
    ) {
      group.lastMessage =
        message;
    }
  }

  return Array.from(
    departments.values()
  ).sort(
    (a, b) => {
      const dateA =
        new Date(
          a.lastMessage?.createdAt ||
            0
        ).getTime();

      const dateB =
        new Date(
          b.lastMessage?.createdAt ||
            0
        ).getTime();

      return dateB - dateA;
    }
  );
}

/*
 * =========================================================
 * PAGE
 * =========================================================
 */

function MessagesPageContent() {
  const router =
    useRouter();

  const searchParams =
    useSearchParams();

  const requestedJobId =
    searchParams.get("jobId");

  const requestedRecipientId =
    searchParams.get(
      "recipientId"
    );

  const requestedJobTitle =
    searchParams.get(
      "jobTitle"
    );

  const requestedCompany =
    searchParams.get(
      "company"
    );

  const [user, setUser] =
    useState(null);

  const [messages, setMessages] =
    useState([]);

  const [
    selectedConversation,
    setSelectedConversation,
  ] = useState(null);

  const [
    selectedDepartment,
    setSelectedDepartment,
  ] = useState(null);

  const [
    selectedDepartmentSeeker,
    setSelectedDepartmentSeeker,
  ] = useState(null);

  const [reply, setReply] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [sending, setSending] =
    useState(false);

  const [deleting, setDeleting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [
    deleteTarget,
    setDeleteTarget,
  ] = useState(null);

  /*
   * =========================================================
   * LOAD MESSAGES
   * =========================================================
   */

  const loadMessages =
    useCallback(
      async (
        currentUser,
        jobId = null
      ) => {
        const userId =
          getUserId(
            currentUser
          );

        if (!userId) {
          throw new Error(
            "Unable to identify the logged-in user."
          );
        }

        const validJobId =
          Number(jobId);

        let query = "";

        if (
          Number.isInteger(
            validJobId
          ) &&
          validJobId > 0
        ) {
          query =
            `?jobId=${encodeURIComponent(
              validJobId
            )}`;
        }

        const separator =
          query ? "&" : "?";

        const result =
          await apiFetch(
            `/api/messages${query}${separator}_t=${Date.now()}`
          );

        const freshMessages =
          getMessageArray(
            result
          );

        setMessages(
          freshMessages
        );

        return freshMessages;
      },
      []
    );

  /*
   * =========================================================
   * INITIAL LOAD
   * =========================================================
   */

  const loadEverything =
    useCallback(
      async () => {
        try {
          setLoading(true);
          setError("");

          const storedUser =
            getStoredUser();

          if (!storedUser) {
            router.replace(
              "/auth/login"
            );
            return;
          }

          setUser(
            storedUser
          );

          await loadMessages(
            storedUser
          );
        } catch (err) {
          console.error(
            "[Messages]",
            err
          );

          setError(
            err?.message ||
              "Unable to load messages."
          );
        } finally {
          setLoading(false);
        }
      },
      [
        loadMessages,
        router,
      ]
    );

  useEffect(() => {
    loadEverything();
  }, [loadEverything]);

  /*
   * =========================================================
   * GROUPS
   * =========================================================
   */

  const seekerConversations =
    useMemo(() => {
      if (
        !user ||
        user.role !==
          "SEEKER"
      ) {
        return [];
      }

      return groupSeekerConversations(
        messages,
        getUserId(user)
      );
    }, [
      messages,
      user,
    ]);

  const employerDepartments =
    useMemo(() => {
      if (
        !user ||
        user.role !==
          "EMPLOYER"
      ) {
        return [];
      }

      return groupEmployerDepartments(
        messages
      );
    }, [
      messages,
      user,
    ]);

  /*
   * =========================================================
   * SEEKER - OPEN FIRST / EXISTING CONVERSATION
   * =========================================================
   */

  useEffect(() => {
    if (
      !user ||
      user.role !==
        "SEEKER" ||
      loading ||
      !requestedJobId ||
      !requestedRecipientId
    ) {
      return;
    }

    const jobId =
      Number(
        requestedJobId
      );

    const recipientId =
      Number(
        requestedRecipientId
      );

    if (
      !Number.isInteger(
        jobId
      ) ||
      jobId <= 0
    ) {
      setError(
        "Unable to identify the selected job."
      );

      return;
    }

    if (
      !Number.isInteger(
        recipientId
      ) ||
      recipientId <= 0
    ) {
      setError(
        "Unable to identify the employer."
      );

      return;
    }

    const existingConversation =
      seekerConversations.find(
        (conversation) =>
          Number(
            conversation.jobId
          ) === jobId &&
          Number(
            conversation
              ?.counterpart
              ?.id
          ) === recipientId
      );

    if (
      existingConversation
    ) {
      setSelectedConversation(
        existingConversation
      );

      setReply("");
      setError("");

      return;
    }

    setSelectedConversation({
      id:
        `new:${jobId}:${recipientId}`,

      jobId,

      job: {
        id:
          jobId,

        title:
          requestedJobTitle ||
          "Job",

        company:
          requestedCompany ||
          "",
      },

      counterpart: {
        id:
          recipientId,

        name:
          requestedCompany ||
          "Employer",

        companyName:
          requestedCompany ||
          "",

        role:
          "EMPLOYER",
      },

      messages: [],

      lastMessage:
        null,

      isNew:
        true,
    });

    setReply("");
    setError("");
  }, [
    user,
    loading,
    requestedJobId,
    requestedRecipientId,
    requestedJobTitle,
    requestedCompany,
    seekerConversations,
  ]);

  /*
   * =========================================================
   * EMPLOYER JOB FROM MY JOBS
   * =========================================================
   */

  useEffect(() => {
    if (
      !user ||
      user.role !==
        "EMPLOYER" ||
      loading ||
      !requestedJobId
    ) {
      return;
    }

    const jobId =
      Number(
        requestedJobId
      );

    if (
      !Number.isInteger(
        jobId
      ) ||
      jobId <= 0
    ) {
      return;
    }

    const jobMessages =
      messages.filter(
        (message) =>
          Number(
            message?.job?.id
          ) === jobId ||
          Number(
            message?.jobId
          ) === jobId
      );

    const recipientId =
      Number(
        requestedRecipientId
      );

    if (
      Number.isInteger(
        recipientId
      ) &&
      recipientId > 0
    ) {
      const recipientMessages =
        jobMessages.filter(
          (message) =>
            Number(
              message?.senderId
            ) === recipientId ||
            Number(
              message?.recipientId
            ) === recipientId
        );

      let seeker = null;

      for (
        const message of
        recipientMessages
      ) {
        if (
          Number(
            message?.senderId
          ) === recipientId &&
          message?.sender
        ) {
          seeker =
            message.sender;
          break;
        }

        if (
          Number(
            message?.recipientId
          ) === recipientId &&
          message?.recipient
        ) {
          seeker =
            message.recipient;
          break;
        }
      }

      if (!seeker) {
        seeker = {
          id: recipientId,
          name:
            "Candidate",
          role:
            "SEEKER",
        };
      }

      setSelectedDepartmentSeeker({
        ...seeker,

        jobs: [
          {
            id: jobId,

            title:
              requestedJobTitle ||
              jobMessages?.[0]
                ?.job?.title ||
              "Job",

            company:
              requestedCompany ||
              jobMessages?.[0]
                ?.job?.company ||
              "",
          },
        ],

        messages:
          recipientMessages,

        selectedJobId:
          jobId,

        isNew:
          recipientMessages.length === 0,
      });

      setSelectedDepartment(
        null
      );

      setReply("");
      setError("");

      return;
    }

    const seekers =
      new Map();

    for (
      const message of
      jobMessages
    ) {
      let seeker = null;

      if (
        message?.sender?.role ===
        "SEEKER"
      ) {
        seeker =
          message.sender;
      } else if (
        message?.recipient?.role ===
        "SEEKER"
      ) {
        seeker =
          message.recipient;
      }

      if (
        seeker?.id
      ) {
        if (
          !seekers.has(
            Number(
              seeker.id
            )
          )
        ) {
          seekers.set(
            Number(
              seeker.id
            ),
            {
              ...seeker,

              messages: [],
            }
          );
        }

        seekers
          .get(
            Number(
              seeker.id
            )
          )
          .messages.push(
            message
          );
      }
    }

    if (
      seekers.size > 0
    ) {
      const job =
        jobMessages.find(
          (message) =>
            message?.job
        )?.job || {
          id: jobId,

          title:
            requestedJobTitle ||
            "Job",

          company:
            requestedCompany ||
            "",
        };

      const department =
        {
          id:
            `JOB-${jobId}`,

          name:
            job.title ||
            "Job",

          departmentHeadName:
            null,

          jobs:
            new Map([
              [
                jobId,
                {
                  id:
                    jobId,

                  title:
                    job.title ||
                    "Job",

                  messages:
                    jobMessages.length,
                },
              ],
            ]),

          seekers,

          messages:
            jobMessages,

          lastMessage:
            jobMessages[
              jobMessages.length - 1
            ] || null,

          isJobContext:
            true,
        };

      setSelectedDepartment(
        department
      );

      setSelectedDepartmentSeeker(
        null
      );

      setReply("");
      setError("");

      return;
    }

    setSelectedDepartment(
      null
    );

    setSelectedDepartmentSeeker(
      null
    );

    setSelectedConversation(
      null
    );

    setError("");
  }, [
    user,
    loading,
    requestedJobId,
    requestedRecipientId,
    requestedJobTitle,
    requestedCompany,
    messages,
  ]);

  /*
   * =========================================================
   * OPEN SEEKER CONVERSATION
   * =========================================================
   */

  const openSeekerConversation =
    (conversation) => {
      setSelectedConversation(
        conversation
      );

      setReply("");
      setError("");
    };

  /*
   * =========================================================
   * REFRESH
   * =========================================================
   */

  const refresh = async () => {
    if (!user) {
      return;
    }

    setSelectedConversation(
      null
    );

    setSelectedDepartment(
      null
    );

    setSelectedDepartmentSeeker(
      null
    );

    setError("");

    await loadEverything();
  };

  /*
   * =========================================================
   * EMPLOYER DEPARTMENT
   * =========================================================
   */

  const openDepartment =
    (department) => {
      setSelectedDepartment(
        department
      );

      setSelectedDepartmentSeeker(
        null
      );

      setError("");
    };

  /*
   * =========================================================
   * EMPLOYER CANDIDATE
   * =========================================================
   */

  const openEmployerSeeker =
    (seeker) => {
      if (
        !selectedDepartment
      ) {
        return;
      }

      const seekerMessages =
        selectedDepartment.messages.filter(
          (message) =>
            Number(
              message?.senderId
            ) ===
              Number(
                seeker.id
              ) ||
            Number(
              message?.recipientId
            ) ===
              Number(
                seeker.id
              )
        );

      const jobs =
        new Map();

      for (
        const message of
        seekerMessages
      ) {
        const job =
          message?.job;

        if (!job?.id) {
          continue;
        }

        if (
          !jobs.has(
            Number(job.id)
          )
        ) {
          jobs.set(
            Number(job.id),
            {
              id:
                Number(job.id),

              title:
                job.title ||
                "Untitled Job",

              messages: [],
            }
          );
        }

        jobs
          .get(
            Number(job.id)
          )
          .messages.push(
            message
          );
      }

      setSelectedDepartmentSeeker({
        ...seeker,

        jobs:
          Array.from(
            jobs.values()
          ),

        messages:
          seekerMessages,
      });

      setReply("");
      setError("");
    };

  /*
   * =========================================================
   * BACK
   * =========================================================
   */

  const goBack = () => {
    if (
      selectedDepartmentSeeker
    ) {
      setSelectedDepartmentSeeker(
        null
      );

      setReply("");
      setError("");

      return;
    }

    if (
      selectedDepartment
    ) {
      setSelectedDepartment(
        null
      );

      setReply("");
      setError("");

      return;
    }

    if (
      selectedConversation
    ) {
      setSelectedConversation(
        null
      );

      setReply("");
      setError("");

      if (
        requestedJobId
      ) {
        router.push(
          "/messages"
        );
      }
    }
  };

  /*
   * =========================================================
   * SEND MESSAGE
   * =========================================================
   */

  const sendMessage =
    async () => {
      const content =
        reply.trim();

      if (
        !content ||
        sending
      ) {
        return;
      }

      let jobId = null;
      let recipientId = null;

      if (
        user?.role ===
        "SEEKER"
      ) {
        jobId =
          Number(
            selectedConversation
              ?.jobId
          );

        recipientId =
          Number(
            selectedConversation
              ?.counterpart
              ?.id
          );

        if (
          !jobId &&
          requestedJobId
        ) {
          jobId =
            Number(
              requestedJobId
            );
        }

        if (
          !recipientId &&
          requestedRecipientId
        ) {
          recipientId =
            Number(
              requestedRecipientId
            );
        }
      }

      if (
        user?.role ===
        "EMPLOYER"
      ) {
        recipientId =
          Number(
            selectedDepartmentSeeker
              ?.id
          );

        jobId =
          Number(
            selectedDepartmentSeeker
              ?.jobs?.[0]
              ?.id
          );
      }

      if (
        !Number.isInteger(
          Number(jobId)
        ) ||
        Number(jobId) <= 0 ||
        !Number.isInteger(
          Number(recipientId)
        ) ||
        Number(recipientId) <= 0
      ) {
        setError(
          "Unable to determine this conversation."
        );

        return;
      }

      try {
        setSending(true);
        setError("");

        const response =
          await apiFetch(
            `/api/jobs/${Number(
              jobId
            )}/messages`,
            {
              method:
                "POST",

              body:
                JSON.stringify({
                  content,

                  recipientId:
                    Number(
                      recipientId
                    ),
                }),
            }
          );

        const createdMessage =
          getSingleMessage(
            response
          );

        const localMessage = {
          ...(createdMessage ||
            {}),

          id:
            createdMessage?.id ||
            `local-${Date.now()}`,

          content:
            createdMessage?.content ??
            content,

          senderId:
            createdMessage?.senderId ??
            getUserId(user),

          recipientId:
            createdMessage?.recipientId ??
            Number(
              recipientId
            ),

          createdAt:
            createdMessage?.createdAt ||
            new Date().toISOString(),

          sender:
            createdMessage?.sender ||
            {
              id:
                getUserId(user),

              name:
                user?.name ||
                "",

              email:
                user?.email ||
                "",

              role:
                user?.role ||
                "EMPLOYER",
            },

          recipient:
            createdMessage?.recipient ||
            selectedDepartmentSeeker ||
            selectedConversation
              ?.counterpart,

          job:
            createdMessage?.job ||
            {
              id:
                Number(
                  jobId
                ),

              title:
                selectedDepartmentSeeker
                  ?.jobs?.[0]
                  ?.title ||
                selectedConversation
                  ?.job
                  ?.title ||
                "Job",

              company:
                selectedDepartmentSeeker
                  ?.jobs?.[0]
                  ?.company ||
                selectedConversation
                  ?.job
                  ?.company ||
                "",
            },
        };

        /*
         * =====================================================
         * SEEKER
         * =====================================================
         */

        if (
          user?.role ===
            "SEEKER" &&
          selectedConversation
        ) {
          setSelectedConversation(
            (current) => {
              if (!current) {
                return current;
              }

              return {
                ...current,

                isNew:
                  false,

                messages: [
                  ...(current.messages ||
                    []),

                  localMessage,
                ],

                lastMessage:
                  localMessage,
              };
            }
          );

          setMessages(
            (current) => [
              ...current,
              localMessage,
            ]
          );

          setReply("");

          /*
           * Silent background synchronization.
           *
           * If this fails, the message is already saved and
           * displayed locally. Do NOT show an error banner.
           */

          try {
            const fresh =
              await apiFetch(
                `/api/messages?_t=${Date.now()}`
              );

            const freshMessages =
              getMessageArray(
                fresh
              );

            const freshConversation =
              groupSeekerConversations(
                freshMessages,
                getUserId(user)
              ).find(
                (conversation) =>
                  Number(
                    conversation.jobId
                  ) ===
                    Number(
                      jobId
                    ) &&
                  Number(
                    conversation
                      ?.counterpart
                      ?.id
                  ) ===
                    Number(
                      recipientId
                    )
              );

            if (
              freshConversation
            ) {
              setMessages(
                freshMessages
              );

              setSelectedConversation(
                freshConversation
              );
            }
          } catch (
            refreshError
          ) {
            console.error(
              "[Messages] Background seeker refresh error:",
              refreshError
            );

            /*
             * Intentionally do NOT call setError().
             */
          }

          return;
        }

        /*
         * =====================================================
         * EMPLOYER
         * =====================================================
         */

        if (
          user?.role ===
            "EMPLOYER" &&
          selectedDepartmentSeeker
        ) {
          /*
           * Immediately show the reply.
           */

          setSelectedDepartmentSeeker(
            (current) => {
              if (!current) {
                return current;
              }

              return {
                ...current,

                messages: [
                  ...(current.messages ||
                    []),

                  localMessage,
                ],
              };
            }
          );

          /*
           * Keep global messages state synchronized locally.
           */

          setMessages(
            (current) => [
              ...current,
              localMessage,
            ]
          );

          setReply("");

          /*
           * Silent background synchronization.
           *
           * The user does not wait for this request and
           * no error banner is shown if it fails.
           */

          try {
            const fresh =
              await apiFetch(
                `/api/messages?_t=${Date.now()}`
              );

            const freshMessages =
              getMessageArray(
                fresh
              );

            const freshConversationMessages =
              freshMessages.filter(
                (message) =>
                  (
                    Number(
                      message?.senderId
                    ) ===
                      Number(
                        recipientId
                      ) ||
                    Number(
                      message?.recipientId
                    ) ===
                      Number(
                        recipientId
                      )
                  ) &&
                  (
                    Number(
                      message?.job?.id
                    ) ===
                      Number(
                        jobId
                      ) ||
                    Number(
                      message?.jobId
                    ) ===
                      Number(
                        jobId
                      )
                  )
              );

            const serverHasNewMessage =
              freshConversationMessages.some(
                (message) =>
                  String(
                    message?.content
                  ) ===
                    content &&
                  Number(
                    message?.senderId
                  ) ===
                    getUserId(user)
              );

            if (
              serverHasNewMessage
            ) {
              setMessages(
                freshMessages
              );

              setSelectedDepartmentSeeker(
                (current) => {
                  if (!current) {
                    return current;
                  }

                  return {
                    ...current,

                    messages:
                      freshConversationMessages,
                  };
                }
              );
            }
          } catch (
            refreshError
          ) {
            console.error(
              "[Messages] Background employer refresh error:",
              refreshError
            );

            /*
             * Intentionally do NOT call setError().
             */
          }

          return;
        }
      } catch (err) {
        /*
         * This is a REAL send error.
         * Keep showing it to the user.
         */

        console.error(
          "[Messages] Send error:",
          err
        );

        setError(
          err?.message ||
            "Unable to send message."
        );
      } finally {
        setSending(false);
      }
    };

  /*
   * =========================================================
   * DELETE SEEKER CONVERSATION
   * =========================================================
   */

  const deleteSeekerConversation =
    (conversation) => {
      if (
        !conversation ||
        deleting
      ) {
        return;
      }

      setDeleteTarget({
        type:
          "SEEKER",

        conversation,
      });
    };

  /*
   * =========================================================
   * DELETE EMPLOYER CONVERSATION
   * =========================================================
   */

  const deleteEmployerConversation =
    () => {
      if (
        !selectedDepartmentSeeker ||
        deleting
      ) {
        return;
      }

      const job =
        selectedDepartmentSeeker
          ?.jobs?.[0];

      if (!job?.id) {
        setError(
          "Unable to determine the conversation job."
        );

        return;
      }

      setDeleteTarget({
        type:
          "EMPLOYER",
      });
    };

  /*
   * =========================================================
   * CONFIRM DELETE
   * =========================================================
   */

  const confirmDeleteConversation =
    async () => {
      if (
        !deleteTarget ||
        deleting
      ) {
        return;
      }

      try {
        setDeleting(true);
        setError("");

        if (
          deleteTarget.type ===
          "SEEKER"
        ) {
          const conversation =
            deleteTarget
              .conversation;

          if (
            conversation?.isNew
          ) {
            setSelectedConversation(
              null
            );

            setDeleteTarget(
              null
            );

            if (
              requestedJobId
            ) {
              router.push(
                "/messages"
              );
            }

            return;
          }

          await apiFetch(
            `/api/jobs/${Number(
              conversation.jobId
            )}/messages`,
            {
              method:
                "POST",

              body:
                JSON.stringify({
                  action:
                    "DELETE_CONVERSATION",

                  conversationWith:
                    Number(
                      conversation
                        .counterpart
                        ?.id
                    ),
                }),
            }
          );

          setSelectedConversation(
            null
          );
        }

        if (
          deleteTarget.type ===
          "EMPLOYER"
        ) {
          const job =
            selectedDepartmentSeeker
              ?.jobs?.[0];

          if (!job?.id) {
            throw new Error(
              "Unable to determine the conversation job."
            );
          }

          await apiFetch(
            `/api/jobs/${Number(
              job.id
            )}/messages`,
            {
              method:
                "POST",

              body:
                JSON.stringify({
                  action:
                    "DELETE_CONVERSATION",

                  conversationWith:
                    Number(
                      selectedDepartmentSeeker
                        ?.id
                    ),
                }),
            }
          );

          setSelectedDepartmentSeeker(
            null
          );
        }

        setDeleteTarget(
          null
        );

        await loadMessages(
          user
        );
      } catch (err) {
        console.error(
          "[Messages] Delete error:",
          err
        );

        setError(
          err?.message ||
            "Unable to delete conversation."
        );
      } finally {
        setDeleting(false);
      }
    };

  const cancelDeleteConversation =
    () => {
      if (deleting) {
        return;
      }

      setDeleteTarget(
        null
      );
    };

  /*
   * =========================================================
   * RENDER
   * =========================================================
   */

  if (
    loading ||
    !user
  ) {
    return (
      <PageShell
        title="Messages"
        description="View and manage your conversations."
      >
        <div className="empty">
          Loading messages...
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Messages"
      description={
        user.role ===
        "EMPLOYER"
          ? "Manage candidate conversations by department."
          : "View your conversations with employers."
      }
      actions={
        <button
          type="button"
          onClick={
            refresh
          }
          className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 cursor-pointer"
        >
          Refresh
        </button>
      }
    >
      {error ? (
        <div className="alert mb-5">
          {error}
        </div>
      ) : null}

      {/* =====================================================
          SEEKER
          ===================================================== */}

      {user.role ===
      "SEEKER" ? (
        <>
          {!selectedConversation ? (
            seekerConversations.length ===
            0 ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 text-center">
                <div className="text-5xl">
                  💬
                </div>

                <h3 className="mt-4 text-xl font-semibold text-white">
                  No conversations yet
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Your employer messages will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {seekerConversations.map(
                  (
                    conversation
                  ) => (
                    <div
                      key={
                        conversation.id
                      }
                      className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-semibold text-white">
                            {
                              conversation
                                .counterpart
                                ?.name ||
                              "Employer"
                            }
                          </h3>

                          <p className="mt-2 text-sm font-medium text-sky-400">
                            {
                              conversation
                                .job
                                ?.title ||
                              "Job"
                            }
                          </p>

                          <p className="mt-1 truncate text-sm text-slate-500">
                            {
                              conversation
                                .job
                                ?.company ||
                              ""
                            }
                          </p>
                        </div>

                        <span className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-400">
                          {formatCount(
                            conversation
                              .messages
                              .length
                          )}
                        </span>
                      </div>

                      <div className="mt-4 border-t border-slate-800 pt-4">
                        <p className="truncate text-sm text-slate-400">
                          {
                            conversation
                              .lastMessage
                              ?.content ||
                            ""
                          }
                        </p>
                      </div>

                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openSeekerConversation(
                              conversation
                            )
                          }
                          className="flex-1 rounded-xl border border-sky-500/60 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-sky-400 transition hover:bg-sky-500/20 cursor-pointer"
                        >
                          Open conversation →
                        </button>

                        <button
                          type="button"
                          disabled={
                            deleting
                          }
                          onClick={() =>
                            deleteSeekerConversation(
                              conversation
                            )
                          }
                          className="rounded-xl border border-red-500/30 px-4 py-2.5 text-red-300 transition hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )
          ) : (
            <div>
              <button
                type="button"
                onClick={
                  goBack
                }
                className="mb-5 text-sm font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                ← Back to conversations
              </button>

              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50">
                <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
                  <div>
                    <h2 className="text-2xl font-semibold text-white">
                      {
                        selectedConversation
                          .counterpart
                          ?.name ||
                        "Employer"
                      }
                    </h2>

                    <p className="mt-1 text-sm text-sky-400">
                      {
                        selectedConversation
                          .job
                          ?.title ||
                        "Job"
                      }
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {
                        selectedConversation
                          .job
                          ?.company ||
                        ""
                      }
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      deleteSeekerConversation(
                        selectedConversation
                      )
                    }
                    disabled={
                      deleting
                    }
                    className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>

                <div className="min-h-[380px] space-y-4 px-6 py-6">
                  {!selectedConversation
                    .messages
                    ?.length ? (
                    <div className="flex min-h-[280px] items-center justify-center text-center">
                      <div>
                        <div className="text-4xl">
                          💬
                        </div>

                        <p className="mt-3 text-sm text-slate-500">
                          Start a new conversation with this employer.
                        </p>
                      </div>
                    </div>
                  ) : (
                    selectedConversation.messages.map(
                      (
                        message
                      ) => {
                        const mine =
                          Number(
                            message.senderId
                          ) ===
                          getUserId(
                            user
                          );

                        return (
                          <div
                            key={
                              message.id
                            }
                            className={`flex ${
                              mine
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                                mine
                                  ? "border border-sky-500/30 bg-sky-500/10"
                                  : "border border-slate-700 bg-slate-800/70"
                              }`}
                            >
                              <p className="text-sm text-slate-200 whitespace-pre-wrap break-words">
                                {
                                  message.content
                                }
                              </p>

                              <p className="mt-2 text-[11px] text-slate-500">
                                {formatDate(
                                  message.createdAt
                                )}
                              </p>
                            </div>
                          </div>
                        );
                      }
                    )
                  )}
                </div>

                <div className="border-t border-slate-800 p-5">
                  <div className="flex gap-3">
                    <input
                      value={
                        reply
                      }
                      onChange={(
                        event
                      ) =>
                        setReply(
                          event
                            .target
                            .value
                        )
                      }
                      onKeyDown={(
                        event
                      ) => {
                        if (
                          event.key ===
                            "Enter" &&
                          !event.shiftKey
                        ) {
                          event.preventDefault();

                          sendMessage();
                        }
                      }}
                      placeholder="Reply to employer..."
                      disabled={
                        sending
                      }
                      className="field flex-1"
                    />

                    <button
                      type="button"
                      onClick={
                        sendMessage
                      }
                      disabled={
                        sending ||
                        !reply.trim()
                      }
                      className="btn-primary min-w-[100px] cursor-pointer disabled:cursor-not-allowed"
                    >
                      {sending
                        ? "Sending..."
                        : "Send"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}

      {/* =====================================================
          EMPLOYER
          ===================================================== */}

      {user.role ===
      "EMPLOYER" ? (
        <>
          {!selectedDepartment &&
          !selectedDepartmentSeeker ? (
            employerDepartments.length ===
            0 ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 text-center">
                <div className="text-5xl">
                  💬
                </div>

                <h3 className="mt-4 text-xl font-semibold text-white">
                  No conversations yet
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Candidate messages will appear here.
                </p>

                {requestedJobId ? (
                  <p className="mt-3 text-sm text-sky-400">
                    No conversation exists yet for this job.
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {employerDepartments.map(
                  (
                    department
                  ) => {
                    const seekerCount =
                      department
                        .seekers
                        .size;

                    return (
                      <button
                        key={
                          department.id
                        }
                        type="button"
                        onClick={() =>
                          openDepartment(
                            department
                          )
                        }
                        className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-left transition hover:border-sky-500/40 cursor-pointer"
                      >
                        <div className="flex items-start gap-4">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                              Department
                            </p>

                            <h3 className="mt-2 break-words text-xl font-semibold leading-7 text-white">
                              {
                                department.name
                              }
                            </h3>

                            {department.departmentHeadName ? (
                              <p className="mt-2 text-sm text-slate-500">
                                Department Head:{" "}
                                <span className="text-slate-300">
                                  {
                                    department.departmentHeadName
                                  }
                                </span>
                              </p>
                            ) : null}
                          </div>

                          <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-xl border border-slate-700">
                            <strong className="text-2xl leading-none text-white">
                              {
                                seekerCount
                              }
                            </strong>

                            <span className="mt-1 text-[11px] text-slate-500">
                              {seekerCount ===
                              1
                                ? "SEEKER"
                                : "SEEKERS"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                          <span className="text-sm text-slate-400">
                            💬{" "}
                            {formatCount(
                              department
                                .messages
                                .length
                            )}
                          </span>

                          <span className="text-sm font-medium text-sky-400">
                            View conversations →
                          </span>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            )
          ) : null}

          {selectedDepartment &&
          !selectedDepartmentSeeker ? (
            <div>
              <button
                type="button"
                onClick={
                  goBack
                }
                className="mb-5 text-sm font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                ← Back to departments
              </button>

              <div className="mb-6">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {selectedDepartment.isJobContext
                    ? "Job"
                    : "Department"}
                </p>

                <h2 className="mt-2 text-2xl font-semibold text-white">
                  {
                    selectedDepartment.name
                  }
                </h2>

                {selectedDepartment.departmentHeadName ? (
                  <p className="mt-2 text-sm text-slate-500">
                    Department Head:{" "}
                    <span className="text-slate-300">
                      {
                        selectedDepartment.departmentHeadName
                      }
                    </span>
                  </p>
                ) : null}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40">
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Candidate conversations
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      Select a candidate to open the conversation.
                    </p>
                  </div>

                  <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-400">
                    {
                      selectedDepartment
                        .seekers
                        .size
                    }{" "}
                    {selectedDepartment
                      .seekers
                      .size ===
                    1
                      ? "candidate"
                      : "candidates"}
                  </span>
                </div>

                <div className="divide-y divide-slate-800">
                  {Array.from(
                    selectedDepartment
                      .seekers
                      .values()
                  ).map(
                    (
                      seeker
                    ) => {
                      const seekerMessages =
                        selectedDepartment.messages.filter(
                          (
                            message
                          ) =>
                            Number(
                              message?.senderId
                            ) ===
                              Number(
                                seeker.id
                              ) ||
                            Number(
                              message?.recipientId
                            ) ===
                              Number(
                                seeker.id
                              )
                        );

                      return (
                        <button
                          key={
                            seeker.id
                          }
                          type="button"
                          onClick={() =>
                            openEmployerSeeker(
                              seeker
                            )
                          }
                          className="group flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-slate-800/35 cursor-pointer"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-sm font-semibold text-slate-200">
                            {getInitials(
                              seeker.name
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">
                              {
                                seeker.name
                              }
                            </p>

                            <p className="mt-1 truncate text-xs text-slate-500">
                              {
                                seeker.email
                              }
                            </p>
                          </div>

                          <div className="hidden shrink-0 items-center rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400 sm:flex">
                            {formatCount(
                              seekerMessages.length
                            )}
                          </div>

                          <span className="text-sm font-medium text-sky-400">
                            View →
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {selectedDepartmentSeeker ? (
            <div>
              <button
                type="button"
                onClick={
                  goBack
                }
                className="mb-5 text-sm font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                ← Back to candidates
              </button>

              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50">
                <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
                  <div>
                    <h2 className="text-2xl font-semibold text-white">
                      {
                        selectedDepartmentSeeker
                          .name
                      }
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      {
                        selectedDepartmentSeeker
                          .email
                      }
                    </p>

                    {selectedDepartmentSeeker
                      .jobs
                      ?.length ? (
                      <p className="mt-2 text-sm text-sky-400">
                        {
                          selectedDepartmentSeeker
                            .jobs?.[0]
                            ?.title
                        }
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={
                      deleteEmployerConversation
                    }
                    disabled={
                      deleting
                    }
                    className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>

                <div className="min-h-[380px] space-y-4 px-6 py-6">
                  {!selectedDepartmentSeeker
                    .messages
                    ?.length ? (
                    <div className="flex min-h-[280px] items-center justify-center text-center">
                      <div>
                        <div className="text-4xl">
                          💬
                        </div>

                        <p className="mt-3 text-sm text-slate-500">
                          Start a new conversation with this candidate.
                        </p>
                      </div>
                    </div>
                  ) : (
                    selectedDepartmentSeeker.messages.map(
                      (
                        message
                      ) => {
                        const mine =
                          Number(
                            message.senderId
                          ) ===
                          getUserId(
                            user
                          );

                        return (
                          <div
                            key={
                              message.id
                            }
                            className={`flex ${
                              mine
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                                mine
                                  ? "border border-sky-500/30 bg-sky-500/10"
                                  : "border border-slate-700 bg-slate-800/70"
                              }`}
                            >
                              <p className="text-sm text-slate-200 whitespace-pre-wrap break-words">
                                {
                                  message.content
                                }
                              </p>

                              <p className="mt-2 text-[11px] text-slate-500">
                                {formatDate(
                                  message.createdAt
                                )}
                              </p>
                            </div>
                          </div>
                        );
                      }
                    )
                  )}
                </div>

                <div className="border-t border-slate-800 p-5">
                  <div className="flex gap-3">
                    <input
                      value={
                        reply
                      }
                      onChange={(
                        event
                      ) =>
                        setReply(
                          event
                            .target
                            .value
                        )
                      }
                      onKeyDown={(
                        event
                      ) => {
                        if (
                          event.key ===
                            "Enter" &&
                          !event.shiftKey
                        ) {
                          event.preventDefault();

                          sendMessage();
                        }
                      }}
                      placeholder="Reply to candidate..."
                      disabled={
                        sending
                      }
                      className="field flex-1"
                    />

                    <button
                      type="button"
                      onClick={
                        sendMessage
                      }
                      disabled={
                        sending ||
                        !reply.trim()
                      }
                      className="btn-primary min-w-[100px] cursor-pointer disabled:cursor-not-allowed"
                    >
                      {sending
                        ? "Sending..."
                        : "Reply"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {/* =====================================================
          DELETE CONFIRMATION
          ===================================================== */}

      {deleteTarget ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-white">
              Delete conversation?
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              This will remove the conversation from your side only. The other person will still have their copy.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={
                  cancelDeleteConversation
                }
                disabled={
                  deleting
                }
                className="btn-secondary cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={
                  confirmDeleteConversation
                }
                disabled={
                  deleting
                }
                className="btn-danger cursor-pointer disabled:opacity-50"
              >
                {deleting
                  ? "Deleting..."
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <PageShell
          title="Messages"
          description="View and manage your conversations."
        >
          <div className="empty">
            Loading messages...
          </div>
        </PageShell>
      }
    >
      <MessagesPageContent />
    </Suspense>
  );
}