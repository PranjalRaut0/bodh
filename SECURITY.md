# Security Policy

## Scope

Bodh is an evolving research collaboration platform. The repository is public, but the hosted application has not yet been deployed. The supported environment for security testing is a local instance created using the setup instructions in the README.

Security-sensitive areas include:

- Authentication and session handling
- Database row-level security (RLS) and access to private research content
- File uploads and storage access
- Project membership, roles and invitations
- Moderation permissions and privileged operations
- Exposure of environment variables, credentials or personal data

## Reporting a vulnerability

Please do not disclose suspected vulnerabilities in a public issue or pull request.

Until a dedicated security contact is published, contact the repository maintainer privately through the email address listed on the maintainer's GitHub profile. Include:

- A concise description of the suspected vulnerability
- The affected component, route or database policy, if known
- Steps to reproduce in a local or otherwise authorized environment
- The potential impact and any suggested mitigation

Do not include real credentials, private user data or sensitive production information in a report.

## Responsible testing

- Test only systems and data you own or have explicit permission to assess.
- Do not attempt to access, modify or delete another person's data.
- Do not perform denial-of-service, spam, social-engineering or destructive testing.
- Do not publish exploit details before the maintainer has had a reasonable opportunity to investigate and address the issue.
- Use local seed accounts and sample data when testing the application.

## Response

Reports will be reviewed as time and project capacity allow. Please allow time for investigation before making a report public. This project does not currently offer a bug bounty or guarantee a response or remediation timeline.
