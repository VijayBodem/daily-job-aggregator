import type { MatchResult } from "./types.js";

/**
 * Common industry tech keywords checked as potential missing skills
 * when they appear in a job description but not in the user's profile.
 */
export const COMMON_STACK_KEYWORDS: readonly string[] = [
  "GraphQL",
  "Kubernetes",
  "Python",
  "Java",
  "Go",
  "Angular",
  "Vue",
  "CI/CD",
  "Terraform",
  "Rust",
  "C++",
  "C#",
  ".NET",
  "Ruby",
  "Ruby on Rails",
  "Django",
  "FastAPI",
  "Spring Boot",
  "Svelte",
  "Redux",
  "Elasticsearch",
  "DynamoDB",
  "MySQL",
  "RabbitMQ",
  "gRPC",
  "GCP",
  "Azure",
  "GitHub Actions",
  "Jenkins",
  "Ansible",
  "React Native",
  "Flutter",
  "React",
  "TypeScript",
  "JavaScript",
  "Next.js",
  "Node.js",
  "NestJS",
  "PostgreSQL",
  "Prisma",
  "MongoDB",
  "Redis",
  "Kafka",
  "Socket.IO",
  "Tailwind CSS",
  "Docker",
  "AWS",
];

const SKILL_ALIASES: Record<string, string[]> = {
  react: ["react", "react.js", "reactjs"],
  "next.js": ["next.js", "nextjs"],
  "node.js": ["node.js", "nodejs"],
  "express.js": ["express.js", "expressjs", "express js"],
  "socket.io": ["socket.io", "socketio"],
  "tailwind css": ["tailwind css", "tailwindcss", "tailwind"],
  "material ui": ["material ui", "material-ui", "mui"],
  shadcn: ["shadcn", "shadcn/ui"],
  "redux toolkit": ["redux toolkit", "rtk"],
  "react query": ["react query", "tanstack query", "tanstack/react-query"],
  "rest apis": ["rest api", "rest apis", "restful api", "restful apis"],
  "server-sent events": ["server-sent events", "sse"],
  html5: ["html5", "html"],
  css3: ["css3", "css"],
  jwt: ["jwt", "json web token", "json web tokens"],
  rbac: ["rbac", "role-based access control"],
  postgresql: ["postgresql", "postgres"],
  kubernetes: ["kubernetes", "k8s"],
  "ci/cd": ["ci/cd", "cicd", "ci cd"],
  vue: ["vue", "vue.js", "vuejs"],
  angular: ["angular", "angularjs"],
  go: ["go", "golang"],
  ".net": [".net", "dotnet"],
  "c#": ["c#", "csharp"],
  "c++": ["c++", "cpp"],
  "github actions": ["github actions"],
  "ruby on rails": ["ruby on rails", "rails"],
  "genai/llm integration": [
    "genai/llm integration",
    "genai",
    "gen ai",
    "generative ai",
    "llm",
    "llms",
    "large language model",
    "large language models",
    "langchain",
    "openai",
  ],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPatternForTerm(term: string): RegExp {
  const escaped = escapeRegex(term);
  // Lookarounds allow punctuation skills like C++, C#, .NET, CI/CD
  // while preventing partial word matches (e.g. Java vs JavaScript, Go vs MongoDB).
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9+#])`, "i");
}

function hasSkillMatch(text: string, skill: string): boolean {
  const normalized = skill.trim().toLowerCase();
  if (!normalized) return false;

  const aliases = SKILL_ALIASES[normalized] ?? [normalized];

  return aliases.some((alias) => {
    if (alias === "go") {
      // Avoid matching common English phrasal uses like "go to", "go beyond", "go-to"
      const goRegex =
        /(?<![a-z0-9-])go(?![a-z0-9-])(?!\s+(?:to|for|into|beyond|through|ahead|live|far|deep|on|out|up|down|back|over|away|with|fast|wrong)\b)/gi;
      return goRegex.test(text);
    }

    return buildPatternForTerm(alias).test(text);
  });
}

function normalizeSkillKey(skill: string): string {
  return skill.trim().toLowerCase();
}

/**
 * Matches a job's title and plain-text description against the user's profile skills
 * and detects common missing stack keywords.
 */
export function matchJobSkills(
  title: string,
  plainDescription: string,
  userSkills: readonly string[],
  extraKeywords: readonly string[] = COMMON_STACK_KEYWORDS
): MatchResult {
  const haystack = `${title}\n${plainDescription}`;

  const matchedSkills: string[] = [];
  const seenMatched = new Set<string>();
  const userSkillKeys = new Set<string>();

  for (const rawSkill of userSkills) {
    const skill = rawSkill.trim();
    if (!skill) continue;

    const key = normalizeSkillKey(skill);
    userSkillKeys.add(key);

    if (!seenMatched.has(key) && hasSkillMatch(haystack, skill)) {
      seenMatched.add(key);
      matchedSkills.push(skill);
    }
  }

  const missingSkills: string[] = [];
  const seenMissing = new Set<string>();

  for (const rawKeyword of extraKeywords) {
    const keyword = rawKeyword.trim();
    if (!keyword) continue;

    const key = normalizeSkillKey(keyword);
    if (userSkillKeys.has(key) || seenMissing.has(key)) continue;

    if (hasSkillMatch(haystack, keyword)) {
      seenMissing.add(key);
      missingSkills.push(keyword);
    }
  }

  const totalDetected = matchedSkills.length + missingSkills.length;
  if (totalDetected === 0) {
    return {
      matchScore: 0,
      matchedSkills,
      missingSkills,
    };
  }

  // Combine JD stack fit ratio with matched skill breadth so 1/1 doesn't falsely score 100%
  // while 5+ matches with low missing skills scores high.
  const jdFit = matchedSkills.length / totalDetected;
  const breadthFactor = 0.45 + 0.55 * Math.min(matchedSkills.length / 4, 1);
  const matchScore = Math.max(
    0,
    Math.min(100, Math.round(100 * jdFit * breadthFactor))
  );

  return {
    matchScore,
    matchedSkills,
    missingSkills,
  };
}
