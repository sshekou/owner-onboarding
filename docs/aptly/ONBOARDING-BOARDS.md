# Peak onboarding boards

Current setup: December 9, 2026.

| Board | ID | Folder | Icon / color |
|---|---|---|---|
| Owner Onboarding | iR26Sp874uyGEWF66 | Owner CRM | user-check / purple |
| Property Onboarding | iaK4g9zZ2az7Ky6tt | Owner CRM | house-chimney / blue |

The Property Onboarding field `3TKbQRDLq3SuEvNxJ` (Owner Onboarding) points to the parent Owner Onboarding card. Each portal-created property has exactly one parent; any number of properties may share an owner. Native Aptly card links permit multiple choices; ambiguous links are rejected by the portal.

Owner fields are organized into owner details, entity/agreement, onboarding review, W-9, and payment/ACH groups. Property fields are organized into 11 groups covering details, access, interiors, utilities, exterior/service coverage, association, insurance/services, pets, documents, preparation, and review.

The staff property Start Card shows title, stage, owner relationship and address. Tasks, tags, generic files, last action and due date are hidden. Owner Start Card retains its essential identity/contact/address fields. R5 is absent. Board access remains company-public within Peak, not public Internet access.

See [the full field map](../REFERENCE-FORM-MAPPING.md) and [recreation plan](../FUTUREBUILT-BUILD-PLAN.md). Verified fields/groups JSON snapshots in this directory are authoritative; board-definition JSON omits native relationship/system fields that require UI setup.

The legacy combined board kxntc7pGLhv43drMA remains untouched. New portal intake uses the two dedicated boards; legacy cases are not migrated automatically.
