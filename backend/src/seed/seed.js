'use strict';

/**
 * Idempotent development seed script for GearBeacon.
 * Populates ONLY sample development records — never run against production!
 * Credentials are read from environment variables with clear dev-only reminders.
 */
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { config } = require('../config/env');
const {
  Admin,
  Customer,
  Workshop,
  Vehicle,
  Service,
  WorkshopCapacity,
  AvailabilitySlot,
  Mechanic,
} = require('../models');

async function seed() {
  if (config.isProduction) {
    throw new Error('Refusing to run dev seed script in production environment.');
  }

  await connectDatabase();

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@gearbeacon.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'GearAdmin@2026';

  let admin = await Admin.findOne({ email: adminEmail });
  if (!admin) {
    admin = await Admin.create({
      fullName: 'GearBeacon Super Admin',
      email: adminEmail,
      phone: '+919000000001',
      passwordHash: await Admin.hashPassword(adminPassword),
      tier: 'super_admin',
      permissions: [
        'read:all',
        'manage:customers',
        'manage:workshops',
        'manage:services',
        'manage:bookings',
        'manage:feedback',
      ],
      isActive: true,
    });
    console.info(`[SEED] Created Super Admin: ${adminEmail}`);
  } else {
    console.info(`[SEED] Super Admin already exists: ${adminEmail}`);
  }

  // Platform Catalog Services
  const catalogTemplates = [
    {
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
    },
    {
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
    },
    {
      code: 'CAT-BRAKE-OVERHAUL',
      name: 'Brake Pad & Rotor Inspection',
      category: 'brake_suspension',
      description: 'Complete brake inspection, pad replacement option and fluid check.',
      vehicleCategories: ['car', 'commercial', 'two_wheeler'],
      basePrice: 1499,
      estimatedDurationMinutes: 90,
      supportsPickup: true,
      supportsDoorstep: false,
      warrantyDays: 30,
    },
    {
      code: 'CAT-EV-DIAG',
      name: 'EV Battery & Diagnostics Check',
      category: 'ev_service',
      description: 'High-voltage battery health scan, coolant check and BMS diagnostics.',
      vehicleCategories: ['ev', 'car', 'two_wheeler'],
      basePrice: 1999,
      estimatedDurationMinutes: 90,
      supportsPickup: true,
      supportsDoorstep: false,
      warrantyDays: 30,
    },
  ];

  const createdTemplates = [];
  for (const tpl of catalogTemplates) {
    let doc = await Service.findOne({ code: tpl.code, isPlatformTemplate: true });
    if (!doc) {
      doc = await Service.create({ ...tpl, workshop: null, isPlatformTemplate: true });
    }
    createdTemplates.push(doc);
  }
  console.info(`[SEED] Ensured ${createdTemplates.length} platform service templates`);

  // Sample Approved Workshop
  const workshopEmail = 'workshop.apex@gearbeacon.local';
  const workshopPassword = process.env.SEED_WORKSHOP_PASSWORD || 'ApexWork@2026';
  let workshop = await Workshop.findOne({ email: workshopEmail });
  if (!workshop) {
    workshop = await Workshop.create({
      businessName: 'Apex AutoCare Hub',
      ownerName: 'Arjun Menon',
      email: workshopEmail,
      phone: '+919000000101',
      passwordHash: await Workshop.hashPassword(workshopPassword),
      registrationNumber: 'GB-WS-BLR-1001',
      description: 'Multi-brand service center for cars, EVs, and two-wheelers.',
      address: {
        line1: '42 Indiranagar 100 Feet Rd',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India',
      },
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      supportedVehicleCategories: ['car', 'two_wheeler', 'ev'],
      supportedBrands: ['Maruti', 'Hyundai', 'Tata', 'Honda', 'Ather'],
      serviceModes: ['walk_in', 'pickup_drop', 'doorstep'],
      supportsRoadsideAssistance: true,
      supportsResaleInspection: true,
      serviceRadiusKm: 20,
      pickupCharge: 299,
      doorstepCharge: 499,
      defaultCapacityByCategory: { two_wheeler: 10, car: 6, commercial: 0, ev: 4, other: 0 },
      ratingAverage: 4.6,
      ratingCount: 24,
      approvalStatus: 'approved',
      approvedBy: admin._id,
      approvedAt: new Date(),
      isEmailVerified: true,
    });
    console.info(`[SEED] Created Approved Workshop: ${workshopEmail}`);
  }

  // Ensure Workshop Services linked to catalog
  for (const tpl of createdTemplates) {
    const exists = await Service.findOne({ workshop: workshop._id, catalogService: tpl._id });
    if (!exists) {
      await Service.create({
        workshop: workshop._id,
        catalogService: tpl._id,
        name: tpl.name,
        category: tpl.category,
        description: tpl.description,
        vehicleCategories: tpl.vehicleCategories.filter((c) =>
          workshop.supportedVehicleCategories.includes(c)
        ),
        basePrice: tpl.basePrice,
        estimatedDurationMinutes: tpl.estimatedDurationMinutes,
        supportsDoorstep: tpl.supportsDoorstep,
        supportsPickup: tpl.supportsPickup,
        warrantyDays: tpl.warrantyDays,
        isPlatformTemplate: false,
      });
    }
  }

  // Ensure sample capacity and slots for tomorrow
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await WorkshopCapacity.findOneAndUpdate(
    { workshop: workshop._id, date: tomorrow, vehicleCategory: 'car' },
    {
      $setOnInsert: {
        totalCapacity: 6,
        bookedCount: 0,
        isOpen: true,
      },
    },
    { upsert: true }
  );

  for (const [startTime, endTime] of [
    ['09:00', '11:00'],
    ['11:30', '13:30'],
    ['14:30', '16:30'],
  ]) {
    await AvailabilitySlot.findOneAndUpdate(
      { workshop: workshop._id, date: tomorrow, startTime, vehicleCategory: 'car' },
      { $setOnInsert: { endTime, maxCapacity: 2, bookedCount: 0, isActive: true } },
      { upsert: true }
    );
  }

  // Ensure sample mechanic
  await Mechanic.findOneAndUpdate(
    { workshop: workshop._id, employeeCode: 'APEX-M01' },
    {
      $setOnInsert: {
        fullName: 'Karthik Rao',
        phone: '+919000000201',
        specializations: ['periodic_maintenance', 'brake_suspension', 'diagnostics'],
        vehicleCategories: ['car', 'ev'],
        experienceYears: 7,
        availabilityStatus: 'available',
      },
    },
    { upsert: true }
  );

  // Sample Customer & Vehicle
  const customerEmail = 'customer.demo@gearbeacon.local';
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'DemoCust@2026';
  let customer = await Customer.findOne({ email: customerEmail });
  if (!customer) {
    customer = await Customer.create({
      fullName: 'Priya Sharma',
      email: customerEmail,
      phone: '+919000000301',
      passwordHash: await Customer.hashPassword(customerPassword),
      isEmailVerified: true,
      addresses: [
        {
          label: 'Home',
          line1: '18 Koramangala 4th Block',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560034',
          country: 'India',
          location: { type: 'Point', coordinates: [77.6245, 12.9352] },
          isDefault: true,
        },
      ],
    });
    console.info(`[SEED] Created Demo Customer: ${customerEmail}`);
  }

  await Vehicle.findOneAndUpdate(
    { registrationNumber: 'KA01GB2026' },
    {
      $setOnInsert: {
        customer: customer._id,
        category: 'car',
        make: 'Hyundai',
        model: 'Creta',
        variant: 'SX',
        year: 2023,
        fuelType: 'petrol',
        transmission: 'automatic',
        color: 'White',
        odometerKm: 18500,
      },
    },
    { upsert: true }
  );

  console.info('[SEED] Development seed completed successfully.');
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error('[SEED] Failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
