# Peak onboarding: reference coverage and field mapping

Updated December 9, 2026. Reference reviewed: https://www.provoproperty.management/owner-onboarding-form (embedded Acadia Jotform 222658130974157). This is a functional adaptation of the information collected, using Peak branding and a staged portal.

## Workflow

Verified contact → Owner Onboarding card → one or more Property Onboarding cards. Complete owner intake first; property intake may begin while staff review the owner setup. A submitted property enters Ready for review. Staff return it to Corrections needed to reopen it.

- Owner board: iR26Sp874uyGEWF66
- Property board: iaK4g9zZ2az7Ky6tt
- Property → Owner relationship: 3TKbQRDLq3SuEvNxJ, label Owner Onboarding, filtered to the owner board. The app requires exactly one linked owner; multiple property cards may point to that same owner. Aptly's native relationship editor allows multiple links, so staff should choose one owner; ambiguous property links fail closed in the portal.
- Both boards remain in Owner CRM with their configured icons/colors and existing company-level visibility.
- The legacy combined board is not modified or used by new property intake. Existing legacy cases need an explicit staff migration before they appear in this portal.

## Owner information

| Form | Destination |
|---|---|
| Legal owner / entity | ownerLegalName |
| Full name and primary phone | Verified Aptly contact only |
| Verified email | Session identity; read-only |
| Co-owner name | ownerCoOwnerName; does not grant access or create another login |
| Mailing street/unit/city/state/postal | ownerMailingAddress |
| Mailing country | ownerMailingCountry |
| Entity formation documents | ownerEntityDocuments |
| Payment preference | ownerPaymentMethod |
| Agreement, W-9, ACH, payment readiness | Read-only staff status fields |

## Deliberate adaptations

- Tax identifiers remain in a separate secure W-9 collection process. The portal tracks W-9 review and ACH authorization status, without collecting SSNs, bank account numbers, or routing numbers. A separate collection form/provider is not created by this change.
- Entry/alarm codes use availability and secure-handoff arrangements instead of storing actual codes on company-visible boards. Key/fob counts, mailbox location/number, and parking details are collected.
- Acadia's installation prices, payment authorizations and contractual insurance language are not Peak terms. Access choices, insurance/additional-insured status, bill-review requests, and preparation needs are collected without committing to prices or authorizing charges.
- Full name plus accuracy confirmation and server timestamp replace Acadia's drawn contractual signature. This is an intake acknowledgment, not an e-signature agreement.
- Property year is a whole number rather than a full date. Single-answer questions use selects; multi-answer questions use checkboxes. Optional details may be supplied later.
- HOA contact details are stored as proposed details on the property card, without granting access or changing an existing third-party contact.
- No R5 fields or collection.

## Property field map

141 configured fields (including system overrides and relationship), 11 field groups. Every property form field is checked against the verified schema in automated tests. Address inputs combine into propertyAddress. Checkboxes become Aptly multiselect arrays, except the pre-existing propertyAppliances long-text field, which receives newline-separated choices.

### Property details

| Question | Aptly key | Stored type |
|---|---|---|
| Street address | propertyAddress.street | address component |
| Unit or suite | propertyAddress.unit | address component |
| City | propertyAddress.city | address component |
| State | propertyAddress.state | address component |
| ZIP code | propertyAddress.zip | address component |
| Square footage | propertySquareFootage | number |
| Bedrooms | propertyBedrooms | number |
| Full bathrooms | propertyFullBathrooms | number |
| Half bathrooms | propertyHalfBathrooms | number |
| Built before 1978? | propertyBefore1978 | singleselect |
| Subdivision | propertySubdivision | string |
| Year built | propertyYearBuilt | number |
| Are property taxes current? | propertyTaxesCurrent | singleselect |
| Property type and design | propertyDesign | multiselect |
| Nearby schools, parks and amenities | propertyMarketingInfo | text |
| Current occupancy | propertyOccupancy | singleselect |
| Expected move-out date | propertyMoveOutDate | date |

### Access and inspection

| Question | Aptly key | Stored type |
|---|---|---|
| Will you attend the inspection? | inspectionOwnerAttending | singleselect |
| Access instructions for the team | inspectionAccessRequirements | text |
| Is there an alarm? | inspectionAlarmPresent | singleselect |
| Can the alarm be switched off for the inspection? | inspectionAlarmOff | singleselect |
| Is the property in a gated community? | inspectionGatedCommunity | singleselect |
| Preferred access setup | propertyLockPreference | singleselect |
| House keys available? | propertyHouseKeysAvailable | singleselect |
| House keys count | propertyHouseKeysCount | number |
| House keys details | propertyHouseKeysInfo | string |
| Mailbox keys available? | propertyMailboxKeysAvailable | singleselect |
| Mailbox keys count | propertyMailboxKeysCount | number |
| Mailbox keys details | propertyMailboxKeysInfo | string |
| Garage door openers available? | propertyGarageOpenersAvailable | singleselect |
| Garage door openers count | propertyGarageOpenersCount | number |
| Garage door openers details | propertyGarageOpenersInfo | string |
| Community keys / fobs available? | propertyCommunityFobsAvailable | singleselect |
| Community keys / fobs count | propertyCommunityFobsCount | number |
| Community keys / fobs details | propertyCommunityFobsInfo | string |
| Mailbox number | propertyMailboxNumber | string |
| Mailbox location | propertyMailbox | string |
| Assigned parking space | propertyParkingSpot | string |
| Garage keypad code available? | propertyGarageKeypadAvailable | singleselect |
| Alarm code available? | propertyAlarmCodeAvailable | singleselect |
| Front door code available? | propertyFrontDoorCodeAvailable | singleselect |
| Access handoff arrangements | propertyAccessHandoff | text |

### Interior and systems

| Question | Aptly key | Stored type |
|---|---|---|
| Primary bedroom location | propertyPrimaryBedroomLocation | string |
| Basement | propertyBasement | singleselect |
| Fireplace? | propertyFireplace | singleselect |
| Fireplace location | propertyFireplaceLocation | string |
| Fireplace type | propertyFireplaceType | multiselect |
| Parking types | propertyParkingTypes | multiselect |
| Parking instructions | propertyParking | string |
| Range / stove | propertyStove | singleselect |
| Included appliances | propertyAppliances | text |
| Other appliance details | propertyOtherAppliances | text |
| Water heater | propertyWaterHeater | multiselect |
| Air conditioning | propertyCooling | multiselect |
| Heat source | propertyHeating | multiselect |
| Furnace filter size | propertyFilterSize | string |
| Main water shutoff location | propertyWaterShutoff | string |
| Sprinkler control box location | propertySprinklerControls | string |
| Breaker box / fuse location | propertyBreakerBox | string |

### Utilities and maintenance

| Question | Aptly key | Stored type |
|---|---|---|
| Electricity provider | propertyElectricityProvider | string |
| Electricity paid by | propertyElectricityResponsibility | singleselect |
| Gas provider | propertyGasProvider | string |
| Gas paid by | propertyGasResponsibility | singleselect |
| Water provider | propertyWaterProvider | string |
| Water paid by | propertyWaterResponsibility | singleselect |
| Sewer provider | propertySewerProvider | string |
| Sewer paid by | propertySewerResponsibility | singleselect |
| Trash provider | propertyTrashProvider | string |
| Trash paid by | propertyTrashResponsibility | singleselect |
| Cable provider | propertyCableProvider | string |
| Cable paid by | propertyCableResponsibility | singleselect |
| Trash collection days | propertyTrashDays | multiselect |
| Satellite dish allowed? | propertySatelliteAllowed | singleselect |
| Other utility details | propertyOtherUtilities | text |
| Who handles lawn care? | propertyLawnCare | singleselect |
| Lawn care details (including owner responsibility) | propertyLawnCareDetails | text |
| Snow removal responsibility | propertySnowRemoval | singleselect |
| Irrigation responsibility | propertyIrrigation | singleselect |
| Fenced backyard | propertyFencedYard | singleselect |
| Maintenance / warranty provider | propertyWarrantyProvider | string |
| Policy or account reference | propertyWarrantyAccount | string |
| Coverage and warranty details | propertyWarrantyDetails | text |
| Warranty documents | propertyWarrantyFiles | files |

### Association and compliance

| Question | Aptly key | Stored type |
|---|---|---|
| Is there an HOA or condo association? | propertyHasAssociation | singleselect |
| Association name | propertyAssociationName | string |
| Association contact name | hoaContactName | string |
| Association contact email | hoaContactEmail | email |
| Association contact phone | hoaContactPhone | tel |
| Rules and tenant or amenity requirements | propertyAssociationRules | text |
| Association paperwork | propertyAssociationDocuments | files |
| Is rental approval required? | propertyAssociationApprovalRequired | singleselect |
| Has rental approval been obtained? | propertyAssociationApprovalStatus | singleselect |
| Approval evidence | propertyAssociationApprovalEvidence | file |
| Do you have the rules and bylaws? | propertyAssociationRulesAvailable | singleselect |
| Known rental restrictions? | propertyRentalRestrictions | singleselect |
| Rental restriction details | propertyRentalRestrictionDetails | text |
| Community amenities | propertyCommunityAmenities | multiselect |
| Other community amenities | propertyOtherAmenities | text |
| Known building code or HOA violations? | propertyViolations | singleselect |
| Violation details | propertyViolationDetails | text |

### Insurance, services and pets

| Question | Aptly key | Stored type |
|---|---|---|
| Property and liability insurance | propertyInsuranceStatus | singleselect |
| Insurance carrier | propertyInsuranceCarrier | string |
| Insurance agent name | propertyInsuranceAgent | string |
| Peak listed as additional insured? | propertyAdditionalInsured | singleselect |
| Insurance declaration page | propertyInsuranceFiles | files |
| Would you like Peak to review bills to pay on your behalf? | propertyBillsRequested | singleselect |
| Bill and service details | propertyBillDetails | text |
| Dogs | propertyPetsDogs | singleselect |
| Dogs maximum per household | propertyPetsDogsCount | number |
| Cats | propertyPetsCats | singleselect |
| Cats maximum per household | propertyPetsCatsCount | number |
| Other small animals | propertyPetsSmallAnimals | singleselect |
| Other small animals maximum per household | propertyPetsSmallAnimalsCount | number |
| Pet preference notes | propertyPetNotes | text |

### Documents and preparation

| Question | Aptly key | Stored type |
|---|---|---|
| Current tenant leases | propertyDocumentLeases | singleselect |
| Current tenant leases documents | propertyLeaseFiles | files |
| Move-in reports, photos and ledgers | propertyDocumentMoveIn | singleselect |
| Move-in reports, photos and ledgers documents | propertyTenantFiles | files |
| Insurance declaration | propertyDocumentInsurance | singleselect |
| Eviction orders and filings | propertyDocumentEvictions | singleselect |
| Eviction orders and filings documents | propertyEvictionFiles | files |
| Subsidy contracts and statements | propertyDocumentSubsidies | singleselect |
| Subsidy contracts and statements documents | propertySubsidyFiles | files |
| HOA declarations, rules and bylaws | propertyDocumentAssociation | singleselect |
| Other service contracts | propertyDocumentServices | singleselect |
| Other service contracts documents | propertyServiceFiles | files |
| Would you like help preparing the property? | propertyRentReadyHelp | singleselect |
| Preparation needs | propertyRentReadyNotes | text |
| Areas that need attention | propertyRentReadyItems | multiselect |
| Pricing questions | propertyPricingQuestions | text |

### Review and submit

| Question | Aptly key | Stored type |
|---|---|---|
| Your full name | propertySubmittedBy | string |
| I reviewed these answers and believe they are accurate | propertyInformationConfirmed | singleselect |

## Verification and limitations

20 automated tests pass, including multi-property access isolation, parent revalidation, retry-safe creation, typed submission, draft revision conflicts, upload-ID merging, and all form keys present/grouped on the live schema. A local browser walkthrough using synthetic data covers owner draft navigation, owner submission, all nine property steps, final validation/receipt, a second property and its resumed draft. The browser walkthrough uses a stand-in backend; no production owner records were created as tests. Real OTP email delivery and production contact/card submission still require a live owner acceptance test.

The Sites audience remains owner-private; a public owner launch requires an explicit audience decision and a working verified-email delivery check.
