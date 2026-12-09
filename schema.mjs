export const steps = [
  { label: 'Owner details', title: 'Confirm owner details', description: 'Review the legal owner and primary contact Peak Properties has on file.' },
  { label: 'Property details', title: 'Tell us about the property', description: 'Confirm the address, home details, and current occupancy.' },
  { label: 'Inspection & access', title: 'Plan the inspection', description: 'Help our team coordinate access to the property.' },
  { label: 'Utilities & home', title: 'Utilities and home details', description: 'Share the information the Peak Properties team will need to manage the home.' },
  { label: 'HOA or condo', title: 'HOA or condo association', description: 'Let us know if an association has rules or approvals for renting this property.' },
  { label: 'Documents & review', title: 'Review and submit', description: 'Check your answers and see which documents still need attention.' },
];

const yesNo = ['Yes', 'No'];
const yesNoUnknown = [...yesNo, 'Unknown'];
const is = (key, value) => answers => answers[key] === value;
const isNot = (key, value) => answers => Boolean(answers[key]) && answers[key] !== value;
const field = (key, label, options = {}) => ({ key, label, type: 'text', ...options });
const select = (key, label, options, extra) => field(key, label, { type: 'select', options, ...extra });
const number = (key, label, min = 0) => field(key, label, { type: 'number', min, max: key === 'propertySquareFootage' ? 1000000 : 200 });
const note = (key, label, options) => field(key, label, { type: 'textarea', full: true, ...options });
// `multiple` fields map to Aptly "files" fields (several documents); the others to a single "file" field.
const file = (key, label, { when, multiple = false } = {}) => field(key, label, { type: 'file', full: true, multiple, when });
const address = (prefix, required) => [
  field(prefix + 'Street', 'Street address', { required, full: true }),
  field(prefix + 'Unit', 'Unit or suite', { full: true }),
  field(prefix + 'City', 'City', { required }),
  field(prefix + 'State', 'State', { required }),
  field(prefix + 'Zip', 'ZIP code', { required, inputmode: 'numeric' }),
];

const selfCoordination = answers => ['Vacant', 'Owner occupied'].includes(answers.propertyOccupancy);

export const groups = [
  [
    { title: 'Legal owner or entity', kind: 'entity', fields: [
      field('proposedLegalName', 'Proposed legal name', { full: true, when: is('requestLegalCorrection', 'Yes') }),
    ] },
    { title: 'Primary contact', kind: 'contact', fields: [
      field('contactName', 'Full name', { required: true }),
      field('contactEmail', 'Email address', { type: 'email', required: true, help: 'The email you signed in with. To change it, contact Peak Properties.' }),
      field('contactPhone', 'Phone number (optional)', { type: 'tel' }),
      note('existingOwnerCorrection', 'What should Peak Properties correct?', { when: is('requestOwnerCorrection', 'Yes') }),
    ] },
    { title: 'Legal entity mailing address', kind: 'mailing', fields: address('mailing', false) },
  ],
  [
    { title: 'Property address', fields: address('property', true) },
    { title: 'Home details', fields: [
      number('propertySquareFootage', 'Square footage', 1),
      number('propertyBedrooms', 'Bedrooms'),
      number('propertyFullBathrooms', 'Full bathrooms'),
      number('propertyHalfBathrooms', 'Half bathrooms'),
      select('propertyBefore1978', 'Built before 1978?', yesNoUnknown),
    ] },
    { title: 'Occupancy', fields: [
      select('propertyOccupancy', 'Current occupancy', ['Owner occupied', 'Vacant', 'Tenant occupied'], { required: true }),
      field('propertyMoveOutDate', 'Expected move-out date', { type: 'date', when: isNot('propertyOccupancy', 'Vacant') }),
    ] },
  ],
  [
    { title: 'Inspection coordination', kind: 'inspection', when: selfCoordination, fields: [
      select('inspectionOwnerAttending', 'Will you attend the inspection?', yesNo),
      note('inspectionAccessRequirements', 'Access instructions for the team', { when: is('inspectionOwnerAttending', 'No'), help: 'Share coordination details only. Keep entry and gate codes private.' }),
      select('inspectionAlarmPresent', 'Is there an alarm?', yesNoUnknown),
      select('inspectionAlarmOff', 'Can the alarm be switched off for the inspection?', yesNoUnknown, { when: is('inspectionAlarmPresent', 'Yes') }),
      select('inspectionGatedCommunity', 'Is the property in a gated community?', yesNoUnknown),
    ] },
  ],
  [
    { title: 'Utility providers', fields: ['Electricity', 'Gas', 'Water', 'Sewer', 'Trash'].map(name => field('property' + name + 'Provider', name + ' provider')) },
    { title: 'Lawn care', fields: [
      select('propertyLawnCare', 'Who handles lawn care?', ['Tenant', 'HOA or condo', 'Other', 'To confirm']),
      note('propertyLawnCareDetails', 'Lawn care details', { when: is('propertyLawnCare', 'Other') }),
    ] },
    { title: 'Appliances and warranties', fields: [
      note('propertyAppliances', 'Included appliances', { help: 'List appliances that will stay, including the washer and dryer if applicable.' }),
      note('propertyWarrantyDetails', 'Warranty details'),
      file('propertyWarrantyFiles', 'Warranty documents', { multiple: true }),
      field('propertyWaterShutoff', 'Main water shutoff location', { full: true }),
    ] },
    { title: 'Mailbox and parking', fields: [
      field('propertyMailbox', 'Mailbox location'),
      field('propertyParking', 'Parking instructions'),
    ] },
  ],
  [
    { title: 'Association status', fields: [
      select('propertyHasAssociation', 'Is there an HOA or condo association?', ['Yes', 'No', 'Unsure'], { required: true, full: true }),
    ] },
    { title: 'Association details', when: is('propertyHasAssociation', 'Yes'), fields: [
      field('propertyAssociationName', 'Association name', { full: true }),
      field('hoaContactName', 'Association contact name'),
      field('hoaContactEmail', 'Association contact email', { type: 'email' }),
      field('hoaContactPhone', 'Association contact phone', { type: 'tel' }),
      note('propertyAssociationRules', 'Rules and tenant or amenity requirements'),
      file('propertyAssociationDocuments', 'Association paperwork', { multiple: true }),
      select('propertyAssociationApprovalRequired', 'Is rental approval required?', yesNoUnknown),
      select('propertyAssociationApprovalStatus', 'Has rental approval been obtained?', ['Yes', 'No', 'Pending', 'Unknown'], {
        when: answers => answers.propertyAssociationApprovalRequired === 'Yes',
      }),
      file('propertyAssociationApprovalEvidence', 'Approval evidence', {
        when: answers => answers.propertyAssociationApprovalRequired === 'Yes' && answers.propertyAssociationApprovalStatus === 'Yes',
      }),
    ] },
  ],
  [
    { title: 'Pricing', fields: [note('propertyPricingQuestions', 'Pricing question (optional)')] },
  ],
];


// Reference-inspired additions. These keys are also the Aptly field UUIDs.
const choices = (key, label, options, extra = {}) => field(key, label, { type: 'checklist', options, full: true, ...extra });
const yn = (key, label, extra) => select(key, label, yesNoUnknown, extra);
const responsibility = ['Tenant', 'Owner', 'HOA or condo', 'Not applicable', 'To confirm'];
const docStatus = ['Attached', 'Not applicable', 'Will send later'];
const section = (title, fields, extra = {}) => ({ title, fields, ...extra });
// Keep the confirmed owner summary first, then separate manageable property sections.
const ownerSummary = groups[0];
const propertyBasics = groups[1];
propertyBasics[1].fields.push(
  field('propertySubdivision', 'Subdivision'),
  field('propertyYearBuilt', 'Year built', {type:'number', min:1700, max:2200}),
  yn('propertyTaxesCurrent', 'Are property taxes current?'),
  choices('propertyDesign', 'Property type and design', ['House','Townhome','Condo','Duplex','Triplex','Fourplex','5+ units','Ranch / rambler','2 stories','3 stories','Split level']),
  note('propertyMarketingInfo', 'Nearby schools, parks and amenities')
);
const oldAccess = groups[2];
oldAccess.push(section('Keys and entry', [
  select('propertyLockPreference','Preferred access setup',['Existing keypad','New keypad','Permanent lockbox','Discuss with Peak']),
  ...[['HouseKeys','House keys'],['MailboxKeys','Mailbox keys'],['GarageOpeners','Garage door openers'],['CommunityFobs','Community keys / fobs']].flatMap(([key,label])=>[
    yn('property'+key+'Available',label+' available?'), number('property'+key+'Count',label+' count'), field('property'+key+'Info',label+' details')
  ]),
  field('propertyMailboxNumber','Mailbox number'), field('propertyMailbox','Mailbox location'),
  field('propertyParkingSpot','Assigned parking space'),
  ...[['GarageKeypad','Garage keypad'],['AlarmCode','Alarm'],['FrontDoorCode','Front door']].map(([key,label])=>yn('property'+key+'Available',label+' code available?',{help:'Peak will arrange a secure handoff of access codes.'})),
  note('propertyAccessHandoff','Access handoff arrangements',{help:'Do not enter alarm, gate or door codes here. Tell us how to coordinate their secure delivery.'})
]));
const interior = [section('Rooms and features',[
  field('propertyPrimaryBedroomLocation','Primary bedroom location'),
  select('propertyBasement','Basement',['Finished','Unfinished','Partially finished','None','Unknown']),
  yn('propertyFireplace','Fireplace?'),
  field('propertyFireplaceLocation','Fireplace location',{when:is('propertyFireplace','Yes')}),
  choices('propertyFireplaceType','Fireplace type',['Gas','Wood burning','Electric','Other'],{when:is('propertyFireplace','Yes')}),
  choices('propertyParkingTypes','Parking types',['Garage','Carport','Driveway','Community parking','Off-street','Street only','None']),
  field('propertyParking','Parking instructions',{full:true}),
]), section('Appliances and systems',[
  select('propertyStove','Range / stove',['Gas','Electric','Induction','None','Other','Unknown']),
  choices('propertyAppliances','Included appliances',['Refrigerator','Ice maker','Dishwasher','Microwave','Garbage disposal','Water softener','Washing machine','Electric dryer','Gas dryer','Stackable washer/dryer','Connections only','No laundry appliances or connections','Other']),
  note('propertyOtherAppliances','Other appliance details'),
  choices('propertyWaterHeater','Water heater',['Gas','Electric','Tankless','Other','Unknown']),
  choices('propertyCooling','Air conditioning',['Central air','Wall unit','Window unit','Evaporative cooler','None','Other','Unknown']),
  choices('propertyHeating','Heat source',['Furnace','Hot water / steam','Electric floor','Wall','Room heater','Heat pump','Other','Unknown']),
  field('propertyFilterSize','Furnace filter size'), field('propertyWaterShutoff','Main water shutoff location'),
  field('propertySprinklerControls','Sprinkler control box location'), field('propertyBreakerBox','Breaker box / fuse location')
])];
const utilities = [section('Utility providers and responsibility',[
  ...['Electricity','Gas','Water','Sewer','Trash','Cable'].flatMap(name=>[field('property'+name+'Provider',name+' provider'),select('property'+name+'Responsibility',name+' paid by',responsibility)]),
  choices('propertyTrashDays','Trash collection days',['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Unknown']),
  yn('propertySatelliteAllowed','Satellite dish allowed?'),note('propertyOtherUtilities','Other utility details')
]),section('Exterior care',[
  select('propertyLawnCare','Who handles lawn care?',['Tenant','HOA or condo','Other','To confirm']),
  note('propertyLawnCareDetails','Lawn care details (including owner responsibility)',{when:is('propertyLawnCare','Other')}),
  select('propertySnowRemoval','Snow removal responsibility',responsibility),
  select('propertyIrrigation','Irrigation responsibility',responsibility),
  select('propertyFencedYard','Fenced backyard',['Yes','No','Partial','Unknown'])
]),section('Warranty and service coverage',[
  field('propertyWarrantyProvider','Maintenance / warranty provider'),field('propertyWarrantyAccount','Policy or account reference'),
  note('propertyWarrantyDetails','Coverage and warranty details'),file('propertyWarrantyFiles','Warranty documents',{multiple:true})
])];
const association = groups[4];
association[1].fields.push(yn('propertyAssociationRulesAvailable','Do you have the rules and bylaws?'),yn('propertyRentalRestrictions','Known rental restrictions?'),note('propertyRentalRestrictionDetails','Rental restriction details',{when:is('propertyRentalRestrictions','Yes')}),choices('propertyCommunityAmenities','Community amenities',['Clubhouse','Pool','Playground','Tennis court','Fitness center','Other']),note('propertyOtherAmenities','Other community amenities'));
association.push(section('Property compliance',[yn('propertyViolations','Known building code or HOA violations?'),note('propertyViolationDetails','Violation details',{when:is('propertyViolations','Yes')})]));
const insurance = [section('Property insurance',[
  select('propertyInsuranceStatus','Property and liability insurance',['Yes','No','In progress','Unknown']),
  field('propertyInsuranceCarrier','Insurance carrier'),field('propertyInsuranceAgent','Insurance agent name'),
  select('propertyAdditionalInsured','Peak listed as additional insured?',['Yes','No','In progress','To confirm'],{help:'Peak will confirm the requirements in your management agreement.'}),
  file('propertyInsuranceFiles','Insurance declaration page',{multiple:true})
]),section('Bills and services',[
  yn('propertyBillsRequested','Would you like Peak to review bills to pay on your behalf?'),
  note('propertyBillDetails','Bill and service details',{when:is('propertyBillsRequested','Yes'),help:'This is a request for review, not authorization to pay.'})
]),section('Pet preferences',[
  ...[['Dogs','Dogs'],['Cats','Cats'],['SmallAnimals','Other small animals']].flatMap(([key,label])=>[
    select('propertyPets'+key,label,['Yes','No','Property manager can decide']),number('propertyPets'+key+'Count',label+' maximum per household')
  ]),note('propertyPetNotes','Pet preference notes')
])];
export const documentChecklist = [
 ['Leases','Current tenant leases','propertyLeaseFiles'],['MoveIn','Move-in reports, photos and ledgers','propertyTenantFiles'],
 ['Insurance','Insurance declaration','propertyInsuranceFiles'],['Evictions','Eviction orders and filings','propertyEvictionFiles'],
 ['Subsidies','Subsidy contracts and statements','propertySubsidyFiles'],['Association','HOA declarations, rules and bylaws','propertyAssociationDocuments'],
 ['Services','Other service contracts','propertyServiceFiles']
];
const documents = [section('Document checklist',documentChecklist.flatMap(([key,label,fileKey])=>[
  select('propertyDocument'+key,label,docStatus),
  ...(['Insurance','Association'].includes(key)?[]:[file(fileKey,label+' documents',{multiple:true})])
])), section('Preparing the home',[
  select('propertyRentReadyHelp','Would you like help preparing the property?',['Yes','No','Let’s discuss']),
  note('propertyRentReadyNotes','Preparation needs'),
  choices('propertyRentReadyItems','Areas that need attention',['Appliances','Cabinets and drawers','Lights and bulbs','Trim and baseboards','Window coverings','Walls and ceilings','Heating systems and filters','Fireplace','Plumbing fixtures','Bathroom tile and enclosures','Windows and tracks','Doors and tracks','Outdoor areas and garage','Hard floors','Carpets','Lawn and landscaping','Satellite equipment','Smoke / carbon monoxide alarms']),
  note('propertyPricingQuestions','Pricing questions')
])];
const finalReview = [section('Confirm your information',[
  field('propertySubmittedBy','Your full name',{required:true,full:true,help:'Confirms who provided these answers. This does not sign a management agreement or authorize charges.'}),
  select('propertyInformationConfirmed','I reviewed these answers and believe they are accurate',['Yes'],{required:true,full:true})
])];
groups.splice(0, groups.length, ownerSummary, propertyBasics, oldAccess, interior, utilities, association, insurance, documents, finalReview);
steps.splice(0,steps.length,...[
 ['Owner','Review owner details','Your owner setup is already on file. Flag any corrections below.'],
 ['Property','Property details','Tell us about this home and its occupancy.'],
 ['Access','Access and inspection','Help Peak coordinate keys and safe access.'],
 ['Interior','Interior and systems','Rooms, appliances and the systems that keep the home running.'],
 ['Utilities','Utilities and maintenance','Providers, responsibilities and service coverage.'],
 ['Association','Association and compliance','Association contacts, rules and known issues.'],
 ['Insurance & pets','Insurance, services and pets','Share coverage details and your preferences for review.'],
 ['Documents','Documents and preparation','Attach available records or tell us what will follow later.'],
 ['Review','Review and submit','Check your answers before sending them to Peak Properties.']
].map(([label,title,description])=>({label,title,description})));

export function visibleGroups(step, engagement, answers) {
  return groups[step].filter(group => !group.when || group.when(answers)).map(group => ({
    ...group,
    fields: group.fields.filter(field => {
      if (engagement.owner.relationship === 'existing') {
        if (group.kind === 'mailing') return false;
        if (group.kind === 'contact' && field.key !== 'existingOwnerCorrection') return false;
      }
      return !field.when || field.when(answers);
    }),
  }));
}

export function validateStep(step, engagement, answers) {
  const errors = {};
  for (const { fields } of visibleGroups(step, engagement, answers)) {
    for (const field of fields) {
      const value = answers[field.key];
      const required = field.required || ['proposedLegalName', 'existingOwnerCorrection'].includes(field.key);
      if (required && !value) errors[field.key] = field.key === 'propertyInformationConfirmed' ? 'Confirm that you reviewed your answers.' : 'Enter ' + field.label.toLowerCase() + '.';
      if (value && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field.key] = 'Enter a valid email address.';
      if (value && field.type === 'number' && (!/^\d+$/.test(value) || Number(value) < field.min || Number(value) > field.max)) {
        errors[field.key] = 'Enter a whole number between ' + field.min + ' and ' + field.max + '.';
      }
      if (value && field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) {
        errors[field.key] = 'Enter a valid date.';
      }
    }
  }
  if (step === 0 && answers.ownerConfirmed !== 'Yes') errors.ownerConfirmed = 'Confirm that you reviewed the owner details.';
  return errors;
}

const schemaFields = groups.flatMap(group => group.flatMap(section => section.fields));
export const fileFields = Object.fromEntries(schemaFields.filter(({ type }) => type === 'file').map(({ key, label, multiple, when }) => [key, { label, multiple, when }]));
export const maxFilesPerField = 5;
const flags = ['ownerConfirmed', 'requestLegalCorrection', 'requestOwnerCorrection'];

export function cleanAnswers(input) {
  const answers = {};
  for (const { key, type, options } of schemaFields) {
    if (type === 'file') continue;
    const value = typeof input?.[key] === 'string' ? input[key].trim().slice(0, 1000) : '';
    if (type === 'checklist') answers[key] = [...new Set(value.split('\n').filter(v => options.includes(v)))].join('\n');
    else if (!options || options.includes(value)) answers[key] = value;
  }
  for (const flag of flags) if (input?.[flag] === 'Yes') answers[flag] = 'Yes';
  return answers;
}
