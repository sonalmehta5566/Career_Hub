import { getAuthUser } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET(request) {
    const user = getAuthUser(request);
    if (!user) return errorResponse("UNAUTHORIZED", 401);
    if (user.role !== "EMPLOYER") return errorResponse("FORBIDDEN", 403);

try{
    const jobs = await prisma.job.findMany({
        where: {
             employerId: user.id,
            },
            include: {
                applications: {
                    include: {
                        seeker: {
                            select: {
                                name: true,
                                email: true,
                            },
                        },
                    },
                },
            },
    });

    return successResponse(jobs, 200);

    }  catch (err) {
        return errorResponse({message : "Error fetching jobs for the employer", error: err}, 500);
    }

}