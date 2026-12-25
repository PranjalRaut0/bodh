// Lists that shape the forms and filters. Add or remove entries here; nothing else changes.

export const fields = [
  "Agriculture", "Arts", "Computing", "Economics", "Education", "Engineering",
  "Environment", "Governance", "Health", "History", "Language", "Natural sciences", "Society",
];

export const accountTypes = { student: "Student", faculty: "Faculty", researcher: "Researcher", mentor: "Mentor" } as const;

export const types = {
  idea: { label: "Idea", plural: "Ideas", hint: "A question or early thought" },
  proposal: { label: "Research proposal", plural: "Proposals", hint: "Question, method, plan" },
  resource: { label: "Resource", plural: "Resources", hint: "Dataset, code, method, reading" },
  project: { label: "Research project", plural: "Projects", hint: "A team with an objective" },
} as const;
export type ContributionType = keyof typeof types;
export const isType = (value: string): value is ContributionType => Object.hasOwn(types, value);

export const visibilities = {
  private: { label: "Private", hint: "Only you" },
  collaborators: { label: "Collaborators", hint: "People you invite or approve" },
  public: { label: "Public", hint: "Anyone, with or without an account" },
} as const;
export type Visibility = keyof typeof visibilities;

export const statuses = { open: "Open", in_progress: "In progress", paused: "Paused", completed: "Completed" } as const;
export type Status = keyof typeof statuses;

export const roles = { lead: "Lead researcher", co_researcher: "Co-researcher", contributor: "Contributor", mentor: "Mentor" } as const;
export type Role = keyof typeof roles;

export const resourceKinds = {
  dataset: "Dataset", code: "Code", methodology: "Methodology", material: "Material", literature: "Literature", other: "Other",
} as const;

export const reactions = { insightful: "Insightful", support: "Support", curious: "Curious" } as const;
export type Reaction = keyof typeof reactions;

export const profileLinks = { orcid: "ORCID", scholar: "Google Scholar", website: "Website", github: "GitHub" } as const;

export const personalFields = {
  current_work: "Current work", bio: "About", interests: "Interests", skills: "Skills", links: "Links", affiliations: "Affiliations",
} as const;

export const reportReasons = {
  spam: "Spam", abuse: "Abuse or harassment", plagiarism: "Plagiarism", privacy: "Personal information", other: "Something else",
} as const;

export const upload = {
  maxBytes: 10 * 1024 * 1024,
  types: [
    "application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif",
    "text/csv", "text/plain", "application/zip", "application/x-zip-compressed",
  ],
  accept: ".pdf,.png,.jpg,.jpeg,.webp,.gif,.csv,.txt,.zip",
};
