# Peak Properties: separate onboarding boards

Created and verified December 9, 2026 using Peak Properties’ Doppler `prd` credential.

| Board | Board ID | Custom fields |
| --- | --- | --- |
| Owner Onboarding | `iR26Sp874uyGEWF66` | 22 |
| Property Onboarding | `iaK4g9zZ2az7Ky6tt` | 42 |

Each board also has a Stage field with five stages. The original combined board `kxntc7pGLhv43drMA` and its records were not modified. No automations, test contacts, or onboarding cards were created.

## Relationships to add in Aptly

| On this board | Field label | Link to | Intended relationship |
| --- | --- | --- | --- |
| Property Onboarding | **Owner Onboarding** | New Owner Onboarding board (`iR26Sp874uyGEWF66`) | Each property intake links to its owner intake. One owner intake may have several property intakes. |
| Owner Onboarding | **Portfolio** | Portfolios (`portfolio`) | Link the onboarding owner/entity to its existing portfolio when available. Leave empty for new owners without a portfolio. |
| Property Onboarding | **Unit** | Units (`unit`) | Optional link to the managed unit once it exists. Leave empty while onboarding a new property. |

If Aptly offers a reciprocal field for the first relationship, name it **Property Onboarding** on the Owner Onboarding board. Do not create two independent relationships for the same pair. The required authorization chain is verified contact → `ownerPrimaryContact` on the Owner Onboarding card → **Owner Onboarding** link on the Property Onboarding card. Existing Portfolios → Owners contact links remain the source for profile context.

The API does not support creating `relatedAptlets` relationship fields, so these remain manual. After the relationships exist, read their generated field UUIDs via the configuration API; do not guess them.

## Portal cutover still required

The deployed portal still uses the original combined board. Creating these boards does not switch its reads, writes, uploads, or stored drafts. After the relationships are added, adapt the portal for the separate board IDs and keys, and explicitly handle any existing combined-board intakes/drafts before switching. Preserve automatic contact lookup/creation and the onboarding-first flow for new owners. A missing portfolio or unsigned agreement must not prevent a new owner from starting the requested intake flow; the inherited agreement/entity fields are for staff review, not an instruction to restore the original RedSail access gate.

Owner form data belongs on Owner Onboarding; property/inspection/utility/HOA answers and property attachments belong on Property Onboarding. Profile name/phone edits continue to update the existing contact. Update the owner and property cards without overwriting staff notes or verified contact relationships.

## Stages

Owner: Awaiting owner information → Corrections needed / Ready for review → Onboarded or Canceled.

Property: Awaiting property information → Corrections needed / Ready for review → Onboarded or Canceled.

Onboarded and Canceled are closed stages. New cards start in the corresponding Awaiting information stage.

## Field reference

Field keys match the original portal mapping where used. All custom fields are optional at the board level so creating a new intake card does not require answers that the portal collects later. Portal validation enforces the form’s required inputs. Dropdown values below are stored board values; the UI mapping translates answers where needed (for example Yes → Confirmed for the alarm check).

### Owner Onboarding

| Label | Field key | Type / options |
| --- | --- | --- |
| Primary owner contact | `ownerPrimaryContact` | person |
| Additional owner contacts | `ownerAdditionalContacts` | persons |
| Legal owner or entity name | `ownerLegalName` | string |
| Owner mailing address | `ownerMailingAddress` | address |
| Owner relationship | `ownerRelationship` | singleselect — Needs review; New entity; Existing entity |
| Legal entity confirmed at | `entityConfirmedAt` | datetime-local |
| Management agreement signature status | `msaSignStatus` | singleselect — Not sent; Sent; Partially signed; Fully signed; Declined |
| Management agreement | `managementAgreement` | file |
| Owner intake submitted at | `ownerIntakeSubmittedAt` | datetime-local |
| Owner corrections resolved at | `ownerIntakeResolvedAt` | datetime-local |
| Owner intake corrections | `ownerIntakeCorrections` | text |
| Owner portal follow-ups | `ownerPortalFollowUps` | text |
| W-9 applicability | `w9Applicability` | singleselect — Required; Not required; To confirm |
| W-9 review status | `w9ReviewStatus` | singleselect — Not received; Received; Needs correction; Accepted |
| W-9 existing copy | `w9ExistingCopy` | singleselect — On file; Not on file; To confirm |
| W-9 document | `w9File` | file |

### Property Onboarding

| Label | Field key | Type / options |
| --- | --- | --- |
| Property address | `propertyAddress` | address |
| Square footage | `propertySquareFootage` | number |
| Bedrooms | `propertyBedrooms` | number |
| Full bathrooms | `propertyFullBathrooms` | number |
| Half bathrooms | `propertyHalfBathrooms` | number |
| Built before 1978? | `propertyBefore1978` | singleselect — Yes; No; Unknown |
| Current occupancy | `propertyOccupancy` | singleselect — Owner occupied; Vacant; Tenant occupied |
| Expected move-out date | `propertyMoveOutDate` | date |
| Will you attend the inspection? | `inspectionOwnerAttending` | singleselect — Yes; No |
| Access instructions for the team | `inspectionAccessRequirements` | text |
| Is there an alarm? | `inspectionAlarmPresent` | singleselect — Yes; No; Unknown |
| Can the alarm be switched off for the inspection? | `inspectionAlarmOff` | singleselect — Confirmed; To confirm; Not applicable |
| Is the property in a gated community? | `inspectionGatedCommunity` | singleselect — Yes; No; Unknown |
| Electricity provider | `propertyElectricityProvider` | string |
| Gas provider | `propertyGasProvider` | string |
| Water provider | `propertyWaterProvider` | string |
| Sewer provider | `propertySewerProvider` | string |
| Trash provider | `propertyTrashProvider` | string |
| Who handles lawn care? | `propertyLawnCare` | singleselect — Tenant; HOA or condo; Other; To confirm |
| Lawn care details | `propertyLawnCareDetails` | text |
| Included appliances | `propertyAppliances` | text |
| Warranty details | `propertyWarrantyDetails` | text |
| Warranty documents | `propertyWarrantyFiles` | files |
| Main water shutoff location | `propertyWaterShutoff` | string |
| Mailbox location | `propertyMailbox` | string |
| Parking instructions | `propertyParking` | string |
| Is there an HOA or condo association? | `propertyHasAssociation` | singleselect — Yes; No; Unsure |
| Association name | `propertyAssociationName` | string |
| Rules and tenant or amenity requirements | `propertyAssociationRules` | text |
| Association paperwork | `propertyAssociationDocuments` | files |
| Is rental approval required? | `propertyAssociationApprovalRequired` | singleselect — Yes; No; Unsure |
| Has rental approval been obtained? | `propertyAssociationApprovalStatus` | singleselect — Obtained; Not started; Pending; Needs help |
| Approval evidence | `propertyAssociationApprovalEvidence` | file |
| Pricing question (optional) | `propertyPricingQuestions` | text |
| Association contact | `propertyAssociationContact` | person |
| Proposed association contact name | `hoaContactName` | string |
| Proposed association contact email | `hoaContactEmail` | email |
| Proposed association contact phone | `hoaContactPhone` | tel |
| Property intake submitted at | `propertyIntakeSubmittedAt` | datetime-local |
| Property review corrections | `propertyReviewCorrections` | text |
| Portal follow-ups | `portalFollowUps` | text |
| Association contacts | `hoaContacts` | persons |

`hoaContacts` is the multiple-contact field used by the original form mapping. `propertyAssociationContact` is available as an optional primary association contact; it does not replace `hoaContacts`. W-9 review fields are retained; the inherited R5 fields and section were removed at the user’s request.

Source: https://docs.getaptly.com/api-reference/boards/create-a-board and https://docs.getaptly.com/api-reference/board/add-a-field.

## Icons, colors, and folder

Owner Onboarding: `fa-solid fa-user-check`, purple `#7c3aed`. Property Onboarding: `fa-solid fa-house-chimney`, blue `#1095e7`. Both icon/color values were saved and read back through the API. Target folder: Owner CRM. Folder placement was not confirmed; browser interaction paused when apparent user input appeared in the folder picker.

## Owner board organization and staff entry form

The owner board has five groups: Owner details; Entity and management agreement; Onboarding review; W-9 documents; Payment setup and ACH authorization. All 22 custom fields are assigned to these groups.

The start card shows legal owner/entity name, primary owner contact, owner relationship (default Needs review), and optional owner mailing address, in that order. Aptly’s standard card title remains. Tasks, tags, last action, general file uploads, due date, and review-only custom fields are hidden from initial creation. System-field visibility required the Aptly Start Card UI; these fields were absent from the original configuration-fields API.

Payment setup tracks owner payment method, ACH authorization status (Not requested, Requested, Received, Needs correction, Approved), receipt date/time, reviewer, overall payment readiness, and follow-up notes. The separately collected ACH form remains the place for bank details; this board tracks its receipt and review. No automated payment or external-form integration was added.


## Property field organization

All 42 property custom fields are assigned to seven groups: Property details; Inspection and access; Utilities; Home features and maintenance; Association details and contacts; Property documents; Submission and review. The Stage field remains outside these groups. The intended relationship is one Owner Onboarding card to multiple Property Onboarding cards; the relationship field still needs to be created and mapped.

The owner portal now writes owner intake to the new Owner Onboarding board. Property case APIs still target the original combined board pending the separate property integration.
