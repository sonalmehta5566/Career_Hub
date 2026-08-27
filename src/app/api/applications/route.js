import { errorResponse, successResponse } from "@/lib/api";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request) {
  const user = getAuthUser(request);
  if (!user) return errorResponse("UNAUTHORIZED", 401);

  try {
    if (user.role === "SEEKER") {
      const applications = await prisma.application.findMany({
        where: { seekerId: Number(user.id) },
        include: { job: { select: { id: true, title: true, company: true, location: true, salary: true, type: true, deadline: true } } },
        orderBy: { createdAt: "desc" },
      });
      return successResponse(applications, 200);
    }

    const applications = await prisma.application.findMany({
      where: { job: { employerId: Number(user.id) } },
      include: {
        job: { select: { id: true, title: true, company: true } },
        seeker: { select: { id: true, name: true, email: true, skills: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return successResponse(applications, 200);
  } catch (err) {
    console.error("[Applications GET]", err);
    return errorResponse("Unable to load applications", 500);
  }
}
