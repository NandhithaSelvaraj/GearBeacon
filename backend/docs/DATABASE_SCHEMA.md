# GearBeacon Database Schema Documentation

Database: **MongoDB** via **Mongoose ODM** (`mongoose ^8.9.5`).

All collections include `createdAt` and `updatedAt` timestamps and strip `__v` (and all secret/internal fields such as `passwordHash`, `refreshTokenHash`, `failedLoginAttempts`, `lockUntil`) on JSON serialization.

## Collection Overview (21 Core + 1 Supporting)

| # | Model | Collection | Key Relationships | Key Indexes |
| --- | --- | --- | --- | --- |
| 1 | `Customer` | `customers` | Has many `Vehicle`, `Booking`, `CustomerRequest`, `Insurance`, `Warranty`, `InsuranceClaim`, `ResaleRequest`, `Feedback`, `PaymentRecord` | `email` (unique), `phone` (unique), `addresses.location` (`2dsphere`), `isActive`, `createdAt` |
| 2 | `Workshop` | `workshops` | Has many `Service`, `ServicePackage`, `WorkshopCapacity`, `AvailabilitySlot`, `Mechanic`, `Booking`, `ResaleRequest`; `approvedBy -> Admin` | `email` (unique), `phone` (unique), `registrationNumber` (unique sparse), `location` (`2dsphere`), `{approvalStatus, isActive, supportedVehicleCategories}`, `ratingAverage`, text index |
| 3 | `Admin` | `admins` | Approves `Workshop`, resolves `Feedback`, reviews `InsuranceClaim` | `email` (unique), `phone` (unique sparse), `tier`, `isActive` |
| 4 | `Vehicle` | `vehicles` | `customer -> Customer` | `registrationNumber` (unique), `vin` (unique sparse), `{customer, isActive}`, `category`, `{make, model, year}` |
| 5 | `Service` | `services` | `workshop -> Workshop` (null = platform template), `catalogService -> Service` | `{workshop, category, isActive}`, `{isPlatformTemplate, category}`, text index |
| 6 | `ServicePackage` | `servicepackages` | `workshop -> Workshop`, `services[] -> Service` | `{workshop, vehicleCategory, isActive}` |
| 7 | `Booking` | `bookings` | `customer`, `workshop`, `vehicle`, `slot -> AvailabilitySlot`, `customerRequest`, `servicePackage`, `assignedMechanic -> Mechanic` | `bookingId` (unique), partial unique `{customer, vehicle, slot}` on active statuses, `{workshop, scheduledDate, status}`, `{customer, createdAt}` |
| 8 | `WorkshopCapacity` | `workshopcapacities` | `workshop -> Workshop`; embeds `usageHistory[]` snapshots | unique `{workshop, date, vehicleCategory}`, `{date, vehicleCategory, isOpen}` |
| 9 | `Mechanic` | `mechanics` | `workshop -> Workshop` | `{workshop, availabilityStatus, isActive}`, unique sparse `{workshop, employeeCode}` |
| 10 | `MechanicAssignment` | `mechanicassignments` | `workshop`, `booking`, `mechanic`, `assignedBy -> Workshop` | `{workshop, mechanic, status}`, `{booking, mechanic, status}` |
| 11 | `AvailabilitySlot` | `availabilityslots` | `workshop -> Workshop` | unique `{workshop, date, startTime, vehicleCategory}`, `{workshop, date, isActive}` |
| 12 | `CustomerRequest` | `customerrequests` | `customer`, `vehicle`, `requestedServices[]`, `matchedWorkshops[].workshop`, `selectedWorkshop`, `booking` | `requestId` (unique), `{customer, status, createdAt}`, `location` (`2dsphere`) |
| 13 | `RoadsideAssistance` | `roadsideassistances` | `customer`, `vehicle`, `assignedWorkshop`, `assignedMechanic` | `requestId` (unique), `location` (`2dsphere`), `{customer, createdAt}`, `{status, severity}` |
| 14 | `ServiceHistory` | `servicehistories` | `customer`, `vehicle`, `workshop`, `booking` (unique sparse) | `{vehicle, serviceDate}`, `{customer, serviceDate}` |
| 15 | `Insurance` | `insurances` | `customer`, `vehicle` | `policyNumber` (unique), `{customer, vehicle}`, `{expiryDate, status}` |
| 16 | `Warranty` | `warranties` | `customer`, `vehicle`, `relatedBooking -> Booking` | `{customer, vehicle, status}`, `expiryDate` |
| 17 | `InsuranceClaim` | `insuranceclaims` | `customer`, `vehicle`, `insurance`, `workshop`, `booking`, `reviewedBy -> Admin` | `claimId` (unique), `{customer, createdAt}`, `{status, createdAt}` |
| 18 | `ResaleRequest` | `resalerequests` | `customer`, `vehicle`, `workshop`, `assignedInspector -> Mechanic` | `resaleId` (unique), `{customer, createdAt}`, `{workshop, status}` |
| 19 | `Notification` | `notifications` | Polymorphic `recipientRole` + `recipientId` | `{recipientRole, recipientId, isRead, createdAt}` |
| 20 | `Feedback` | `feedbacks` | `customer`, `workshop`, `booking`, `resolvedBy -> Admin` | `ticketId` (unique), `{workshop, type, createdAt}`, `{type, status, priority}` |
| 21 | `PaymentRecord` | `paymentrecords` | `customer`, `workshop`, `booking`, `roadsideAssistance` | `paymentId` (unique), `gatewayTransactionId` (sparse), `{customer, createdAt}`, `{workshop, status, createdAt}` |
| +1 | `OtpToken` | `otptokens` | Stores SHA-256 hashed 6-digit OTPs | TTL index on `expiresAt` (`expireAfterSeconds: 0`), `{email, role, purpose, createdAt}` |

## Concurrency & Data Integrity Guarantees

1. **Double-Booking Prevention**:
   - Partial unique index on `Booking` for `{ customer, vehicle, slot }` while status is active.
   - Atomic `findOneAndUpdate` on `AvailabilitySlot` checking `$expr: { $lt: ['$bookedCount', '$maxCapacity'] }`.
   - Atomic `findOneAndUpdate` on `WorkshopCapacity` checking `$expr: { $lt: [{ $add: ['$bookedCount', '$reservedWalkInCount'] }, '$totalCapacity'] }`.
   - Executed inside MongoDB multi-document transaction (`withTransaction`), with graceful compensating rollback when running against a standalone dev `mongod`.
2. **Idempotent Capacity Release**:
   - `booking.isCapacityReleased` prevents decrementing slot/capacity twice on repeated requests.
3. **Unique Business IDs**:
   - Format: `GB-{PREFIX}-YYYYMMDD-{6-CHAR}` (`BK`, `REQ`, `RSA`, `CLM`, `RSL`, `TKT`, `PAY`).
4. **Automatic Service History**:
   - Transitioning a `Booking` to `completed` automatically inserts a `ServiceHistory` record (uniquely keyed on `booking`), increments `Workshop.completedBookingsCount`, and updates `Vehicle.lastServiceDate`.
5. **Security**:
   - Passwords hashed with `bcryptjs` (`BCRYPT_SALT_ROUNDS`, default `12`).
   - OTP codes and refresh tokens stored strictly as SHA-256 hashes; compared via `crypto.timingSafeEqual`.
   - Brute-force lockout (`failedLoginAttempts`, `lockUntil`).
