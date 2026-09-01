export function getStoredUser() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return JSON.parse(
      localStorage.getItem("user") || "null"
    );
  } catch {
    return null;
  }
}

export function getToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return localStorage.getItem("token");
}

export async function apiFetch(url, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.headers || {}),
  };

  /*
   * Attach authentication token.
   */
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  /*
   * Only set JSON content type when the body
   * is actually JSON.
   *
   * Do NOT set it for FormData because the browser
   * must automatically set the multipart boundary.
   */
  if (
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers["Content-Type"] = "application/json";
  }

  const method =
    String(options.method || "GET").toUpperCase();

  const requestOptions = {
    ...options,
    headers,
    ...(method === "GET" && !Object.prototype.hasOwnProperty.call(options, "cache")
      ? { cache: "no-cache" }
      : {}),
  };

  let response;

  try {
    response = await fetch(url, requestOptions);
  } catch (error) {
    console.error(
      `[apiFetch] Network error: ${url}`,
      error
    );

    throw new Error(
      "Unable to connect to the server. Please check that the application server is running."
    );
  }

  /*
   * Safely read the response.
   */
  const payload =
    await response
      .json()
      .catch(() => ({}));

  /*
   * API error handling.
   *
   * Supports responses such as:
   *
   * {
   *   success: false,
   *   error: "Something went wrong"
   * }
   *
   * or:
   *
   * {
   *   success: false,
   *   error: {
   *     message: "Something went wrong"
   *   }
   * }
   */
  if (
    !response.ok ||
    payload.success === false
  ) {
    const errorMessage =
      payload?.error?.message ||
      payload?.error ||
      payload?.message ||
      `Request failed with status ${response.status}`;

    /*
     * Log the complete backend response.
     *
     * This is especially useful for the Messages
     * API because it will now show the actual Prisma/API
     * error in the browser console.
     */
    console.error(
      `[apiFetch] ${response.status} ${url}`,
      payload
    );

    throw new Error(
      typeof errorMessage === "string"
        ? errorMessage
        : JSON.stringify(errorMessage)
    );
  }

  return payload.data;
}

export function money(value) {
  return new Intl.NumberFormat(
    "en-US",
    {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }
  ).format(Number(value) || 0);
}

export function shortDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString();
}