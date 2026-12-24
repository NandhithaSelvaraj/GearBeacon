/**
 * ISOLATED DEMO PREVIEW DATA ONLY.
 * --------------------------------
 * This file is NEVER loaded automatically in Live API Mode.
 * It is used strictly when the user explicitly activates "Demo Preview Mode"
 * (sessionStorage gb_demo_mode = "true") so UI layouts can be inspected before
 * MongoDB Atlas is connected. A persistent top banner informs the user whenever
 * this sample data is displayed.
 *
 * No fake AI predictions, fake live GPS telemetry, or fake payment confirmations
 * are stored here.
 */

const isoDaysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const isoDaysAhead = (n) => new Date(Date.now() + n * 86400000).toISOString();

export const DEMO_USERS = {
  customer: {
    _id: '507f1f77bcf86cd799439001',
    role: 'customer',
    fullName: 'Aarav Mehta (Sample)',
    email: 'aarav.sample@gearbeacon.local',
    phone: '+91 98450 11223',
    preferredServiceMode: 'pickup_drop',
    notificationPreferences: { email: true, sms: true, push: true },
    addresses: [
      {
        label: 'Home',
        line1: '42 Indiranagar 100 Feet Rd',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
      },
    ],
  },
  workshop: {
    _id: '507f1f77bcf86cd799439101',
    role: 'workshop',
    businessName: 'Apex Motorworks Bengaluru (Sample)',
    ownerName: 'Vikram Rao',
    email: 'apex.sample@gearbeacon.local',
    phone: '+91 80412 33445',
    approvalStatus: 'approved',
    ratingAverage: 4.7,
    ratingCount: 128,
    registrationNumber: 'KA-WS-2024-8821',
    gstNumber: '29AABCA1234F1Z5',
    description: 'Multi-brand certified workshop for cars, two-wheelers, and EVs.',
    address: {
      line1: '18 Koramangala 4th Block',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560034',
    },
    location: { type: 'Point', coordinates: [77.6245, 12.9352] },
    supportedVehicleCategories: ['two_wheeler', 'car', 'ev'],
    supportedBrands: ['Hyundai', 'Maruti Suzuki', 'Honda', 'Royal Enfield', 'Tata EV'],
    serviceModes: ['walk_in', 'pickup_drop', 'doorstep'],
    supportsRoadsideAssistance: true,
    supportsResaleInspection: true,
    serviceRadiusKm: 25,
    pickupCharge: 199,
    doorstepCharge: 299,
    defaultCapacityByCategory: { two_wheeler: 10, car: 8, commercial: 0, ev: 4, other: 0 },
    certifications: ['ISO 9001:2015', 'EV High-Voltage Certified'],
  },
  admin: {
    _id: '507f1f77bcf86cd799439901',
    role: 'admin',
    fullName: 'GearBeacon Super Admin (Sample)',
    email: 'admin.sample@gearbeacon.local',
    phone: '+91 90000 00001',
    tier: 'super_admin',
    permissions: [
      'read:all',
      'manage:customers',
      'manage:workshops',
      'manage:services',
      'manage:bookings',
      'manage:feedback',
    ],
  },
};

export const DEMO_ADMIN_CUSTOMERS = [
  {
    _id: '507f1f77bcf86cd799439001',
    fullName: 'Aarav Mehta',
    email: 'aarav.sample@gearbeacon.local',
    phone: '+91 98450 11223',
    preferredServiceMode: 'pickup_drop',
    isActive: true,
    createdAt: isoDaysAgo(90),
  },
  {
    _id: '507f1f77bcf86cd799439002',
    fullName: 'Priya Nair',
    email: 'priya.sample@gearbeacon.local',
    phone: '+91 99001 44556',
    preferredServiceMode: 'walk_in',
    isActive: true,
    createdAt: isoDaysAgo(48),
  },
  {
    _id: '507f1f77bcf86cd799439003',
    fullName: 'Rohan Kulkarni',
    email: 'rohan.sample@gearbeacon.local',
    phone: '+91 98112 77889',
    preferredServiceMode: 'doorstep',
    isActive: false,
    createdAt: isoDaysAgo(140),
  },
];

export const DEMO_VEHICLES = [
  {
    _id: '507f1f77bcf86cd799439201',
    category: 'car',
    make: 'Hyundai',
    model: 'Creta',
    variant: 'SX(O)',
    year: 2023,
    registrationNumber: 'KA03MN4521',
    fuelType: 'petrol',
    transmission: 'automatic',
    color: 'Abyss Black',
    odometerKm: 18450,
    vin: 'MALBM51RLPM123456',
    isActive: true,
    owner: { fullName: 'Aarav Mehta' },
  },
  {
    _id: '507f1f77bcf86cd799439202',
    category: 'two_wheeler',
    make: 'Royal Enfield',
    model: 'Hunter 350',
    variant: 'Metro',
    year: 2024,
    registrationNumber: 'KA01JW7890',
    fuelType: 'petrol',
    transmission: 'manual',
    color: 'Rebel Blue',
    odometerKm: 6200,
    isActive: true,
    owner: { fullName: 'Aarav Mehta' },
  },
  {
    _id: '507f1f77bcf86cd799439203',
    category: 'ev',
    make: 'Tata',
    model: 'Nexon EV',
    variant: 'Empowered LR',
    year: 2025,
    registrationNumber: 'KA05EV9012',
    fuelType: 'electric',
    transmission: 'single_speed',
    color: 'Pristine White',
    odometerKm: 4100,
    isActive: true,
    owner: { fullName: 'Priya Nair' },
  },
];

export const DEMO_CATALOG_SERVICES = [
  {
    _id: '507f1f77bcf86cd799439301',
    code: 'CAT-PERIODIC-CAR',
    name: 'Periodic Car Service',
    category: 'periodic_maintenance',
    description: 'Engine oil, oil filter, air filter replacement and 40-point inspection.',
    vehicleCategories: ['car'],
    basePrice: 3499,
    estimatedDurationMinutes: 150,
    supportsPickup: true,
    supportsDoorstep: true,
    warrantyDays: 30,
    isActive: true,
  },
  {
    _id: '507f1f77bcf86cd799439302',
    code: 'CAT-PERIODIC-2W',
    name: 'Two-Wheeler General Service',
    category: 'periodic_maintenance',
    description: 'Oil change, brake tuning, chain lubrication and safety check.',
    vehicleCategories: ['two_wheeler'],
    basePrice: 799,
    estimatedDurationMinutes: 60,
    supportsPickup: true,
    supportsDoorstep: true,
    warrantyDays: 15,
    isActive: true,
  },
  {
    _id: '507f1f77bcf86cd799439303',
    code: 'CAT-BRAKE-CHECK',
    name: 'Brake & Suspension Overhaul',
    category: 'brake_suspension',
    description: 'Pad replacement, rotor skimming, fluid bleed, and suspension check.',
    vehicleCategories: ['car', 'commercial', 'ev'],
    basePrice: 2899,
    estimatedDurationMinutes: 120,
    supportsPickup: true,
    supportsDoorstep: false,
    warrantyDays: 45,
    isActive: true,
  },
  {
    _id: '507f1f77bcf86cd799439304',
    code: 'CAT-EV-DIAG',
    name: 'EV Battery & Diagnostics Scan',
    category: 'ev_service',
    description: 'High-voltage battery health report, coolant check, and software diagnostics.',
    vehicleCategories: ['ev'],
    basePrice: 1999,
    estimatedDurationMinutes: 90,
    supportsPickup: true,
    supportsDoorstep: false,
    warrantyDays: 30,
    isActive: true,
  },
];

export const DEMO_WORKSHOPS = [
  {
    _id: '507f1f77bcf86cd799439101',
    businessName: 'Apex Motorworks Bengaluru',
    ownerName: 'Vikram Rao',
    email: 'apex@example.com',
    phone: '+91 80412 33445',
    approvalStatus: 'approved',
    ratingAverage: 4.7,
    ratingCount: 128,
    distanceKm: 3.2,
    estimatedPrice: 3699,
    address: { line1: '18 Koramangala 4th Block', city: 'Bengaluru', state: 'Karnataka', postalCode: '560034' },
    supportedVehicleCategories: ['two_wheeler', 'car', 'ev'],
    serviceModes: ['walk_in', 'pickup_drop', 'doorstep'],
    pickupCharge: 199,
    doorstepCharge: 299,
    supportsRoadsideAssistance: true,
    supportsResaleInspection: true,
    remainingCapacity: 7,
    services: DEMO_CATALOG_SERVICES.slice(0, 3),
    packages: [
      {
        _id: '507f1f77bcf86cd799439401',
        name: 'Complete Car Care Bundle',
        vehicleCategory: 'car',
        originalPrice: 5499,
        packagePrice: 4299,
        discountPercent: 22,
        estimatedDurationMinutes: 210,
      },
    ],
  },
  {
    _id: '507f1f77bcf86cd799439102',
    businessName: 'Crestline Auto Studio',
    ownerName: 'Neha Sharma',
    email: 'crestline@example.com',
    phone: '+91 80499 88221',
    approvalStatus: 'approved',
    ratingAverage: 4.5,
    ratingCount: 84,
    distanceKm: 5.8,
    estimatedPrice: 3399,
    address: { line1: '112 HSR Layout Sector 2', city: 'Bengaluru', state: 'Karnataka', postalCode: '560102' },
    supportedVehicleCategories: ['car', 'commercial', 'ev'],
    serviceModes: ['walk_in', 'pickup_drop'],
    pickupCharge: 149,
    doorstepCharge: 0,
    supportsRoadsideAssistance: true,
    supportsResaleInspection: true,
    remainingCapacity: 4,
    services: DEMO_CATALOG_SERVICES,
    packages: [],
  },
  {
    _id: '507f1f77bcf86cd799439103',
    businessName: 'Royal Wrench Two-Wheel & Car Hub',
    ownerName: 'Karthik Gowda',
    email: 'royalwrench@example.com',
    phone: '+91 80234 56789',
    approvalStatus: 'pending',
    ratingAverage: 4.3,
    ratingCount: 41,
    distanceKm: 7.4,
    estimatedPrice: 2999,
    address: { line1: '55 Indiranagar 12th Main', city: 'Bengaluru', state: 'Karnataka', postalCode: '560038' },
    supportedVehicleCategories: ['two_wheeler', 'car'],
    serviceModes: ['walk_in', 'doorstep'],
    pickupCharge: 0,
    doorstepCharge: 199,
    supportsRoadsideAssistance: false,
    supportsResaleInspection: false,
    remainingCapacity: 9,
    services: DEMO_CATALOG_SERVICES.slice(0, 2),
    packages: [],
  },
  {
    _id: '507f1f77bcf86cd799439104',
    businessName: 'Metro Fleet & Commercial Care',
    ownerName: 'Suresh Iyer',
    email: 'metrofleet@example.com',
    phone: '+91 80288 77665',
    approvalStatus: 'approved',
    ratingAverage: 4.6,
    ratingCount: 62,
    distanceKm: 11.2,
    estimatedPrice: 4199,
    address: { line1: '7 Peenya Industrial Area', city: 'Bengaluru', state: 'Karnataka', postalCode: '560058' },
    supportedVehicleCategories: ['car', 'commercial', 'ev'],
    serviceModes: ['walk_in', 'pickup_drop'],
    pickupCharge: 299,
    doorstepCharge: 0,
    supportsRoadsideAssistance: true,
    supportsResaleInspection: true,
    remainingCapacity: 11,
    services: DEMO_CATALOG_SERVICES,
    packages: [],
  },
];

export const DEMO_MATCH_RESULTS = DEMO_WORKSHOPS.filter((w) => w.approvalStatus === 'approved').map((w, idx) => ({
  ...w,
  matchScore: [91.4, 86.8, 78.2][idx] || 75.0,
  scoreBreakdown: [
    { distance: 92, price: 86, rating: 94, availability: 88, compatibility: 98 },
    { distance: 80, price: 93, rating: 90, availability: 74, compatibility: 95 },
    { distance: 62, price: 78, rating: 92, availability: 96, compatibility: 90 },
  ][idx] || { distance: 70, price: 75, rating: 82, availability: 80, compatibility: 85 },
}));

export const DEMO_SLOTS = [
  { _id: '507f1f77bcf86cd799439501', date: isoDaysAhead(1).slice(0, 10), startTime: '09:00', endTime: '11:00', vehicleCategory: 'car', maxCapacity: 3, bookedCount: 1, isActive: true },
  { _id: '507f1f77bcf86cd799439502', date: isoDaysAhead(1).slice(0, 10), startTime: '11:00', endTime: '13:00', vehicleCategory: 'car', maxCapacity: 3, bookedCount: 3, isActive: true },
  { _id: '507f1f77bcf86cd799439503', date: isoDaysAhead(1).slice(0, 10), startTime: '14:00', endTime: '16:00', vehicleCategory: 'car', maxCapacity: 4, bookedCount: 2, isActive: true },
  { _id: '507f1f77bcf86cd799439504', date: isoDaysAhead(1).slice(0, 10), startTime: '16:00', endTime: '18:00', vehicleCategory: 'two_wheeler', maxCapacity: 5, bookedCount: 1, isActive: true },
];

export const DEMO_REQUESTS = [
  {
    _id: '507f1f77bcf86cd799439601',
    vehicle: DEMO_VEHICLES[0],
    requestedServiceCategories: ['periodic_maintenance', 'brake_suspension'],
    preferredDate: isoDaysAhead(2).slice(0, 10),
    servicePreference: 'pickup_drop',
    status: 'matched',
    maxBudget: 6000,
    matchedWorkshopsCount: 3,
    createdAt: isoDaysAgo(1),
  },
];

export const DEMO_BOOKINGS = [
  {
    _id: '507f1f77bcf86cd799439701',
    bookingCode: 'GB-2026-10421',
    status: 'in_progress',
    progressPercent: 55,
    stageNote: 'Sample preview status: engine oil drained and brake pads inspected.',
    servicePreference: 'pickup_drop',
    scheduledDate: isoDaysAhead(0).slice(0, 10),
    scheduledSlot: '09:00 - 11:00',
    estimatedAmount: 4299,
    finalAmount: 4299,
    customer: { fullName: 'Aarav Mehta', phone: '+91 98450 11223' },
    vehicle: DEMO_VEHICLES[0],
    workshop: { _id: DEMO_WORKSHOPS[0]._id, businessName: DEMO_WORKSHOPS[0].businessName, phone: DEMO_WORKSHOPS[0].phone },
    assignedMechanic: { fullName: 'Arjun Shetty', phone: '+91 97400 22110', roleInJob: 'lead' },
    services: [DEMO_CATALOG_SERVICES[0]],
    timeline: [
      { status: 'confirmed', note: 'Booking confirmed & slot reserved', at: isoDaysAgo(2) },
      { status: 'checked_in', note: 'Vehicle picked up and checked in', at: isoDaysAgo(0) },
      { status: 'in_progress', note: 'Oil change & brake inspection underway', at: isoDaysAgo(0) },
    ],
  },
  {
    _id: '507f1f77bcf86cd799439702',
    bookingCode: 'GB-2026-10388',
    status: 'completed',
    progressPercent: 100,
    stageNote: 'Service complete and delivered.',
    servicePreference: 'walk_in',
    scheduledDate: isoDaysAgo(15).slice(0, 10),
    scheduledSlot: '11:00 - 13:00',
    estimatedAmount: 899,
    finalAmount: 849,
    customer: { fullName: 'Aarav Mehta', phone: '+91 98450 11223' },
    vehicle: DEMO_VEHICLES[1],
    workshop: { _id: DEMO_WORKSHOPS[0]._id, businessName: DEMO_WORKSHOPS[0].businessName },
    services: [DEMO_CATALOG_SERVICES[1]],
    timeline: [
      { status: 'confirmed', note: 'Confirmed', at: isoDaysAgo(17) },
      { status: 'completed', note: 'Completed & invoiced', at: isoDaysAgo(15) },
    ],
  },
  {
    _id: '507f1f77bcf86cd799439703',
    bookingCode: 'GB-2026-10440',
    status: 'pending',
    progressPercent: 10,
    stageNote: 'Awaiting workshop confirmation.',
    servicePreference: 'walk_in',
    scheduledDate: isoDaysAhead(3).slice(0, 10),
    scheduledSlot: '14:00 - 16:00',
    estimatedAmount: 1999,
    customer: { fullName: 'Priya Nair', phone: '+91 99001 44556' },
    vehicle: DEMO_VEHICLES[2],
    workshop: { _id: DEMO_WORKSHOPS[1]._id, businessName: DEMO_WORKSHOPS[1].businessName },
    services: [DEMO_CATALOG_SERVICES[3]],
    timeline: [{ status: 'pending', note: 'Created', at: isoDaysAgo(0) }],
  },
];

export const DEMO_WORKSHOP_SERVICES = DEMO_CATALOG_SERVICES.map((s) => ({ ...s, isActive: true }));

export const DEMO_PACKAGES = [
  {
    _id: '507f1f77bcf86cd799439401',
    name: 'Complete Car Care Bundle',
    description: 'Periodic maintenance combined with brake & suspension inspection.',
    vehicleCategory: 'car',
    services: [DEMO_CATALOG_SERVICES[0]._id, DEMO_CATALOG_SERVICES[2]._id],
    originalPrice: 6398,
    packagePrice: 4899,
    discountPercent: 23,
    estimatedDurationMinutes: 240,
    warrantyDays: 45,
    includesPickupDrop: true,
    includesDoorstep: false,
    isFeatured: true,
    isActive: true,
  },
];

export const DEMO_MECHANICS = [
  {
    _id: '507f1f77bcf86cd799439801',
    fullName: 'Arjun Shetty',
    employeeCode: 'MCH-101',
    phone: '+91 97400 22110',
    email: 'arjun@example.com',
    specializations: ['periodic_maintenance', 'engine_repair'],
    vehicleCategories: ['car', 'two_wheeler'],
    experienceYears: 7,
    availabilityStatus: 'busy',
    activeJobsCount: 1,
  },
  {
    _id: '507f1f77bcf86cd799439802',
    fullName: 'Deepak Verma',
    employeeCode: 'MCH-102',
    phone: '+91 97400 33112',
    email: 'deepak@example.com',
    specializations: ['ev_service', 'electrical_battery', 'diagnostics'],
    vehicleCategories: ['car', 'ev'],
    experienceYears: 5,
    availabilityStatus: 'available',
    activeJobsCount: 0,
  },
];

export const DEMO_ASSIGNMENTS = [
  {
    _id: '507f1f77bcf86cd799439851',
    bookingCode: 'GB-2026-10421',
    mechanic: DEMO_MECHANICS[0],
    roleInJob: 'lead',
    status: 'in_progress',
    estimatedMinutes: 150,
    createdAt: isoDaysAgo(0),
  },
];

export const DEMO_CAPACITY = [
  { _id: 'cap-1', date: isoDaysAhead(0).slice(0, 10), vehicleCategory: 'car', totalCapacity: 8, bookedCount: 5, reservedWalkInCount: 1, isOpen: true },
  { _id: 'cap-2', date: isoDaysAhead(0).slice(0, 10), vehicleCategory: 'two_wheeler', totalCapacity: 10, bookedCount: 4, reservedWalkInCount: 2, isOpen: true },
  { _id: 'cap-3', date: isoDaysAhead(0).slice(0, 10), vehicleCategory: 'ev', totalCapacity: 4, bookedCount: 2, reservedWalkInCount: 0, isOpen: true },
];

export const DEMO_CAPACITY_HISTORY = [
  { _id: 'ch-1', date: isoDaysAgo(1).slice(0, 10), vehicleCategory: 'car', previousCapacity: 6, totalCapacity: 8, bookedCount: 6, reason: 'Added extra bay for weekend rush', changedAt: isoDaysAgo(1) },
  { _id: 'ch-2', date: isoDaysAgo(3).slice(0, 10), vehicleCategory: 'two_wheeler', previousCapacity: 8, totalCapacity: 10, bookedCount: 7, reason: 'Morning mechanic shift expansion', changedAt: isoDaysAgo(3) },
];

export const DEMO_ROADSIDE = [
  {
    _id: '507f1f77bcf86cd799439861',
    requestCode: 'RS-2026-2019',
    vehicle: DEMO_VEHICLES[0],
    issueType: 'battery_jumpstart',
    severity: 'high',
    status: 'dispatched',
    addressText: 'Outer Ring Road, Bellandur Flyover, Bengaluru',
    contactPhone: '+91 98450 11223',
    estimatedArrivalMinutes: 25,
    estimatedCost: 650,
    workshop: { businessName: DEMO_WORKSHOPS[0].businessName },
    createdAt: isoDaysAgo(0),
  },
];

export const DEMO_HISTORY = [
  {
    _id: 'hist-1',
    vehicle: DEMO_VEHICLES[1],
    workshop: { businessName: DEMO_WORKSHOPS[0].businessName },
    bookingCode: 'GB-2026-10388',
    completedAt: isoDaysAgo(15),
    servicesPerformed: ['Two-Wheeler General Service'],
    totalAmount: 849,
    odometerKm: 6050,
    recommendations: 'Replace rear brake shoe in next 2,500 km.',
  },
];

export const DEMO_INSURANCE = [
  {
    _id: '507f1f77bcf86cd799439871',
    vehicle: DEMO_VEHICLES[0],
    providerName: 'ICICI Lombard General Insurance',
    policyNumber: 'POL-2026-884129',
    policyType: 'zero_depreciation',
    startDate: isoDaysAgo(180).slice(0, 10),
    expiryDate: isoDaysAhead(185).slice(0, 10),
    premiumAmount: 24500,
    insuredDeclaredValue: 1350000,
    status: 'active',
  },
];

export const DEMO_WARRANTIES = [
  {
    _id: '507f1f77bcf86cd799439881',
    vehicle: DEMO_VEHICLES[0],
    warrantyType: 'extended',
    providerName: 'Hyundai Shield of Trust',
    warrantyNumber: 'WAR-HY-99210',
    coveredItem: 'Powertrain & Infotainment',
    startDate: isoDaysAgo(365).slice(0, 10),
    expiryDate: isoDaysAhead(730).slice(0, 10),
    maxOdometerKm: 100000,
    status: 'active',
  },
];

export const DEMO_CLAIMS = [
  {
    _id: '507f1f77bcf86cd799439891',
    claimNumber: 'CLM-2026-4402',
    vehicle: DEMO_VEHICLES[0],
    insurance: DEMO_INSURANCE[0],
    incidentDate: isoDaysAgo(12).slice(0, 10),
    incidentType: 'collision',
    description: 'Minor rear bumper scrape in parking lot.',
    estimatedDamageAmount: 14500,
    approvedAmount: 0,
    status: 'under_review',
  },
];

export const DEMO_RESALE = [
  {
    _id: '507f1f77bcf86cd799439895',
    vehicle: DEMO_VEHICLES[0],
    workshop: { businessName: DEMO_WORKSHOPS[0].businessName },
    currentOdometerKm: 18450,
    ownersCount: 1,
    conditionSelfReport: 'excellent',
    expectedPrice: 1425000,
    offeredPrice: 1390000,
    status: 'offer_shared',
    inspectionReport: {
      overallScore: 88,
      engineCondition: 'Smooth idle, zero leaks',
      exteriorCondition: 'Minor scuff on rear bumper',
      tyresCondition: '75% tread remaining',
      estimatedRepairCost: 6500,
      inspectorNotes: 'Well-maintained single-owner vehicle.',
    },
    createdAt: isoDaysAgo(5),
  },
];

export const DEMO_FEEDBACK = [
  {
    _id: 'fb-1',
    type: 'feedback',
    rating: 5,
    subject: 'Smooth pickup & transparent updates',
    message: 'Appreciate the clear itemized quote before work started.',
    status: 'resolved',
    workshop: { businessName: DEMO_WORKSHOPS[0].businessName },
    customer: { fullName: 'Aarav Mehta' },
    workshopResponse: 'Thank you for trusting Apex Motorworks!',
    createdAt: isoDaysAgo(14),
  },
];

export const DEMO_PAYMENTS = [
  {
    _id: 'pay-1',
    bookingCode: 'GB-2026-10388',
    amount: 849,
    taxAmount: 129,
    method: 'upi',
    status: 'paid',
    gatewayTransactionId: 'SAMPLE-REF-90012',
    createdAt: isoDaysAgo(15),
  },
];

export const DEMO_NOTIFICATIONS = {
  customer: [
    { _id: 'n1', title: 'Booking In Progress', message: 'Sample preview: GB-2026-10421 is at 55% completion.', isRead: false, priority: 'normal', createdAt: isoDaysAgo(0) },
    { _id: 'n2', title: 'Resale Offer Shared', message: 'Sample preview: Inspection score 88/100 ready for review.', isRead: false, priority: 'high', createdAt: isoDaysAgo(1) },
  ],
  workshop: [
    { _id: 'wn1', title: 'New Confirmed Booking', message: 'Sample preview: GB-2026-10440 requested pickup slot.', isRead: false, priority: 'normal', createdAt: isoDaysAgo(0) },
  ],
  admin: [
    { _id: 'an1', title: 'Workshop Approval Pending', message: 'Sample preview: Royal Wrench Two-Wheel & Car Hub awaits review.', isRead: false, priority: 'high', createdAt: isoDaysAgo(1) },
  ],
};

export const DEMO_WORKSHOP_ANALYTICS = {
  dashboard: {
    activeBookings: 6,
    todayBookings: 4,
    completedBookings: 128,
    totalMechanics: 8,
    availableMechanics: 5,
    pendingResale: 2,
    revenueThisMonth: 284500,
    capacityUtilizationPercent: 68,
  },
  analytics: {
    bookingsByStatus: { pending: 3, confirmed: 5, in_progress: 4, quality_check: 2, completed: 42, cancelled: 4 },
    bookingsByCategory: { car: 34, two_wheeler: 18, ev: 8 },
    monthlyTrend: [
      { label: 'Jul', bookings: 24, revenue: 112000 },
      { label: 'Aug', bookings: 31, revenue: 148000 },
      { label: 'Sep', bookings: 29, revenue: 136000 },
      { label: 'Oct', bookings: 38, revenue: 189000 },
      { label: 'Nov', bookings: 44, revenue: 221000 },
      { label: 'Dec', bookings: 52, revenue: 284500 },
    ],
    topMechanics: [
      { name: 'Arjun Shetty', completedJobs: 38, rating: 4.8 },
      { name: 'Deepak Verma', completedJobs: 29, rating: 4.7 },
    ],
    averageRating: 4.7,
  },
};

export const DEMO_ADMIN_ANALYTICS = {
  analytics: {
    totalCustomers: 1240,
    totalVehicles: 1890,
    workshopsByApproval: { approved: 42, pending: 7, rejected: 3, suspended: 1 },
    totalBookings: 4680,
    gmv: 14250000,
    openComplaints: 9,
    pendingClaims: 14,
    monthlyBookings: [
      { label: 'Jul', count: 520, gmv: 1620000 },
      { label: 'Aug', count: 640, gmv: 1940000 },
      { label: 'Sep', count: 710, gmv: 2180000 },
      { label: 'Oct', count: 820, gmv: 2510000 },
      { label: 'Nov', count: 940, gmv: 2890000 },
      { label: 'Dec', count: 1050, gmv: 3110000 },
    ],
    categoryDistribution: { car: 920, two_wheeler: 640, commercial: 190, ev: 140 },
  },
  report: {
    periodBookings: 1050,
    periodRevenue: 3110000,
    completionRate: 91.2,
    cancellationRate: 4.8,
  },
};
