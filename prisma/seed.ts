import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_PROFILE = {
  skills: [
    "React",
    "TypeScript",
    "JavaScript",
    "Next.js",
    "Angular",
    "HTML5",
    "CSS3",
    "Tailwind CSS",
    "Bootstrap",
    "Material UI",
    "ShadCN",
    "Redux",
    "Redux Toolkit",
    "RTK Query",
    "React Query",
    "Zustand",
    "Node.js",
    "Express.js",
    "NestJS",
    "FastAPI",
    "REST APIs",
    "GraphQL",
    "JWT",
    "RBAC",
    "Webhooks",
    "Zod",
    "Stripe",
    "Socket.IO",
    "WebRTC",
    "Server-Sent Events",
    "Kafka",
    "PostgreSQL",
    "Prisma",
    "MongoDB",
    "Mongoose",
    "SQL",
    "Redis",
    "Firebase",
    "AWS",
    "Docker",
    "Docker Compose",
    "CI/CD",
    "Git",
    "GitHub",
    "Postman",
    "Jest",
    "GenAI/LLM integration",
  ],
  targetRoles: [
    "Full Stack Developer",
    "Frontend Developer",
    "Software Engineer",
    "SDE-2",
  ],
  preferredLocations: ["Hyderabad", "Bengaluru", "Remote", "India"],
};

async function main() {
  const existing = await prisma.userProfile.findFirst();

  const profile = existing
    ? await prisma.userProfile.update({
        where: { id: existing.id },
        data: DEFAULT_PROFILE,
      })
    : await prisma.userProfile.create({
        data: DEFAULT_PROFILE,
      });

  console.log("Seeded UserProfile:", profile.id);
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
