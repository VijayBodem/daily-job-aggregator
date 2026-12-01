export interface ReferralMessageInput {
  title: string;
  company: string;
  applyUrl: string;
  externalId?: string;
  matchedSkills?: readonly string[];
  profileSkills?: readonly string[];
}

/**
 * Builds a concise, ready-to-send LinkedIn referral message pre-filled with
 * role title, company, job URL/ID, and top matched skills.
 */
export function buildReferralMessage({
  title,
  company,
  applyUrl,
  externalId,
  matchedSkills = [],
  profileSkills = [],
}: ReferralMessageInput): string {
  const profileSet = new Set(profileSkills.map((s) => s.trim().toLowerCase()));

  // Prioritize matched skills that exist in the user's current profile, then any matched skills, then top profile skills
  const prioritized = matchedSkills.filter((skill) =>
    profileSet.size > 0 ? profileSet.has(skill.trim().toLowerCase()) : true
  );
  const topSkills = (
    prioritized.length > 0
      ? prioritized
      : matchedSkills.length > 0
        ? matchedSkills
        : profileSkills
  ).slice(0, 4);

  const skillPhrase =
    topSkills.length > 0
      ? ` with strong hands-on experience in ${topSkills.join(", ")}`
      : "";

  const jobRef = externalId
    ? `Job ID: ${externalId}\nLink: ${applyUrl}`
    : `Link: ${applyUrl}`;

  return [
    `Hi [Name], hope you're doing well!`,
    ``,
    `I came across the ${title} opening at ${company} and would love to be considered for a referral. I'm a full-stack developer${skillPhrase}, which aligns closely with what the team is looking for.`,
    ``,
    jobRef,
    ``,
    `Would you be open to referring me or sharing my profile with the hiring team? Happy to send over my resume. Thanks!`,
  ].join("\n");
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  return copied;
}
