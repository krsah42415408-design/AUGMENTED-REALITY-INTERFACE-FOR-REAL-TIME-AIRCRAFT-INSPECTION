/**
 * add_ata_chapters.js — Adds missing ATA chapters to components.json
 * 
 * Standard ATA chapters relevant to A320 that are currently missing:
 * ATA 25 - Equipment/Furnishings
 * ATA 44 - Cabin Systems
 * ATA 45 - Central Maintenance System  
 * ATA 47 - Inert Gas System (Nitrogen Generation)
 * ATA 53 - Fuselage Structure
 * ATA 54 - Nacelles/Pylons
 * ATA 55 - Stabilizers
 * ATA 70 - Standard Practices Engine
 * ATA 71 - Powerplant (already exists)
 * ATA 80 - Starting (already exists)
 */

const fs = require('fs');
const path = require('path');

// Helper functions
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(startYear, startMonth, endYear, endMonth) {
  const start = new Date(startYear, startMonth - 1, 1);
  const end = new Date(endYear, endMonth - 1, 28);
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return d.toISOString().split('T')[0];
}

function generateComponent(id, name, ata, ataTitle, system, subsystem, opts = {}) {
  const health = opts.health || randomInt(70, 100);
  const temp = opts.temperature || randomInt(18, 45);
  const cycleHours = opts.cycle_hours || randomInt(500, 8000);
  const maintInterval = opts.maintenance_interval_hours || randomInt(5000, 15000);
  const remaining = maintInterval - cycleHours;
  const warningStatus = health < 75 ? 'caution' : (remaining < 500 ? 'caution' : 'normal');
  const status = warningStatus === 'caution' ? 'maintenance_due' : 'normal';
  
  const errors = [];
  if (health < 75) {
    errors.push(`Warning: ${name} approaching maintenance threshold`);
  }
  if (remaining < 500 && remaining > 0) {
    errors.push('Cycle hours nearing maintenance interval');
  }
  if (remaining <= 0) {
    errors.push(`OVERDUE: ${name} has exceeded maintenance interval`);
  }

  return {
    id: id,
    component_id: id,
    name: name,
    ata: ata,
    ata_title: ataTitle,
    system: system,
    subsystem: subsystem,
    zone: subsystem,
    health: health,
    temperature: temp,
    cycle_hours: cycleHours,
    maintenance_interval_hours: maintInterval,
    last_inspection: randomDate(2025, 1, 2025, 12),
    next_inspection: randomDate(2026, 1, 2026, 12),
    maintenance_due: remaining > 0 ? `${remaining} hrs remaining` : 'OVERDUE',
    status: status,
    warning_status: warningStatus,
    errors: errors,
    description: `${name} — ATA Chapter ${ata} (${ataTitle}). Part of the ${system} system.`
  };
}

// Define new ATA chapters with their components
const newComponents = [
  // ===== ATA 25 - Equipment/Furnishings =====
  generateComponent('ATA25_01', 'Passenger Seat Row 1-5 (Business)', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 3000, maintenance_interval_hours: 15000 }),
  generateComponent('ATA25_02', 'Passenger Seat Row 6-30 (Economy)', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 3200, maintenance_interval_hours: 15000 }),
  generateComponent('ATA25_03', 'Galley Unit Forward', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 24, cycle_hours: 4500, maintenance_interval_hours: 8000 }),
  generateComponent('ATA25_04', 'Galley Unit Aft', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 24, cycle_hours: 4200, maintenance_interval_hours: 8000 }),
  generateComponent('ATA25_05', 'Lavatory Forward', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 5000, maintenance_interval_hours: 6000 }),
  generateComponent('ATA25_06', 'Lavatory Aft 1', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 4800, maintenance_interval_hours: 6000 }),
  generateComponent('ATA25_07', 'Lavatory Aft 2', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 4700, maintenance_interval_hours: 6000 }),
  generateComponent('ATA25_08', 'Overhead Bin Assembly Left', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 2000, maintenance_interval_hours: 20000 }),
  generateComponent('ATA25_09', 'Overhead Bin Assembly Right', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 2100, maintenance_interval_hours: 20000 }),
  generateComponent('ATA25_10', 'Cabin Partition Curtain', '25', 'Equipment/Furnishings', 'Equipment Furnishings', 'fuselage', { temperature: 22, cycle_hours: 1500, maintenance_interval_hours: 10000 }),

  // ===== ATA 44 - Cabin Systems =====
  generateComponent('ATA44_01', 'Cabin Intercommunication Data System', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 35, cycle_hours: 3500, maintenance_interval_hours: 12000 }),
  generateComponent('ATA44_02', 'In-Flight Entertainment Controller', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 38, cycle_hours: 4000, maintenance_interval_hours: 10000 }),
  generateComponent('ATA44_03', 'Cabin Management System', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 36, cycle_hours: 3200, maintenance_interval_hours: 12000 }),
  generateComponent('ATA44_04', 'Passenger Service Unit Left', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 28, cycle_hours: 5000, maintenance_interval_hours: 8000 }),
  generateComponent('ATA44_05', 'Passenger Service Unit Right', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 28, cycle_hours: 4800, maintenance_interval_hours: 8000 }),
  generateComponent('ATA44_06', 'Cabin Lighting Controller', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 32, cycle_hours: 6000, maintenance_interval_hours: 10000 }),
  generateComponent('ATA44_07', 'Seatbelt Sign Controller', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 25, cycle_hours: 7000, maintenance_interval_hours: 15000 }),
  generateComponent('ATA44_08', 'No Smoking Sign Controller', '44', 'Cabin Systems', 'Cabin Systems', 'fuselage', { temperature: 25, cycle_hours: 7000, maintenance_interval_hours: 15000 }),

  // ===== ATA 45 - Central Maintenance System =====
  generateComponent('ATA45_01', 'CMC (Central Maintenance Computer)', '45', 'Central Maintenance System', 'Central Maintenance', 'cockpit', { temperature: 40, cycle_hours: 4000, maintenance_interval_hours: 15000 }),
  generateComponent('ATA45_02', 'BITE Module 1 (Built-In Test Equipment)', '45', 'Central Maintenance System', 'Central Maintenance', 'cockpit', { temperature: 38, cycle_hours: 3800, maintenance_interval_hours: 12000 }),
  generateComponent('ATA45_03', 'BITE Module 2', '45', 'Central Maintenance System', 'Central Maintenance', 'cockpit', { temperature: 38, cycle_hours: 3700, maintenance_interval_hours: 12000 }),
  generateComponent('ATA45_04', 'Diagnostic Data Recorder', '45', 'Central Maintenance System', 'Central Maintenance', 'cockpit', { temperature: 35, cycle_hours: 5000, maintenance_interval_hours: 10000 }),
  generateComponent('ATA45_05', 'Maintenance Data Terminal', '45', 'Central Maintenance System', 'Central Maintenance', 'cockpit', { temperature: 32, cycle_hours: 2500, maintenance_interval_hours: 10000 }),

  // ===== ATA 47 - Inert Gas System =====
  generateComponent('ATA47_01', 'Nitrogen Generation System', '47', 'Inert Gas System', 'Inert Gas', 'wing', { temperature: 30, cycle_hours: 2000, maintenance_interval_hours: 8000 }),
  generateComponent('ATA47_02', 'OBIGGS Controller', '47', 'Inert Gas System', 'Inert Gas', 'wing', { temperature: 35, cycle_hours: 2200, maintenance_interval_hours: 10000 }),
  generateComponent('ATA47_03', 'NEA Distribution Valve', '47', 'Inert Gas System', 'Inert Gas', 'wing', { temperature: 28, cycle_hours: 1800, maintenance_interval_hours: 6000 }),
  generateComponent('ATA47_04', 'Air Separation Module 1', '47', 'Inert Gas System', 'Inert Gas', 'wing', { temperature: 40, cycle_hours: 3000, maintenance_interval_hours: 8000 }),
  generateComponent('ATA47_05', 'Air Separation Module 2', '47', 'Inert Gas System', 'Inert Gas', 'wing', { temperature: 40, cycle_hours: 2800, maintenance_interval_hours: 8000 }),

  // ===== ATA 53 - Fuselage Structure =====
  generateComponent('ATA53_01', 'Forward Fuselage Section 11', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 20, cycle_hours: 10000, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_02', 'Forward Fuselage Section 12', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 20, cycle_hours: 10200, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_03', 'Center Fuselage Section 13/14', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 18, cycle_hours: 10500, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_04', 'Aft Fuselage Section 15/16', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 18, cycle_hours: 10300, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_05', 'Rear Fuselage Section 18', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 22, cycle_hours: 9800, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_06', 'Tail Cone Section 19', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 24, cycle_hours: 9500, maintenance_interval_hours: 36000 }),
  generateComponent('ATA53_07', 'Belly Fairing Assembly', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 15, cycle_hours: 8000, maintenance_interval_hours: 24000 }),
  generateComponent('ATA53_08', 'Radome', '53', 'Fuselage', 'Fuselage Structure', 'fuselage', { temperature: 20, cycle_hours: 6000, maintenance_interval_hours: 12000 }),

  // ===== ATA 54 - Nacelles/Pylons =====
  generateComponent('ATA54_01', 'Engine 1 Nacelle', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 120, cycle_hours: 7500, maintenance_interval_hours: 15000 }),
  generateComponent('ATA54_02', 'Engine 2 Nacelle', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 118, cycle_hours: 7600, maintenance_interval_hours: 15000 }),
  generateComponent('ATA54_03', 'Engine 1 Pylon', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 80, cycle_hours: 9000, maintenance_interval_hours: 24000 }),
  generateComponent('ATA54_04', 'Engine 2 Pylon', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 82, cycle_hours: 8800, maintenance_interval_hours: 24000 }),
  generateComponent('ATA54_05', 'Engine 1 Fan Cowl Door', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 100, cycle_hours: 6000, maintenance_interval_hours: 10000 }),
  generateComponent('ATA54_06', 'Engine 2 Fan Cowl Door', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 102, cycle_hours: 5800, maintenance_interval_hours: 10000 }),
  generateComponent('ATA54_07', 'Engine 1 Thrust Reverser Cowl', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 90, cycle_hours: 5000, maintenance_interval_hours: 12000 }),
  generateComponent('ATA54_08', 'Engine 2 Thrust Reverser Cowl', '54', 'Nacelles/Pylons', 'Nacelles', 'engine', { temperature: 88, cycle_hours: 4800, maintenance_interval_hours: 12000 }),

  // ===== ATA 55 - Stabilizers =====
  generateComponent('ATA55_01', 'Horizontal Stabilizer Structure', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 15, cycle_hours: 8500, maintenance_interval_hours: 24000 }),
  generateComponent('ATA55_02', 'Vertical Stabilizer (Fin)', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 15, cycle_hours: 8200, maintenance_interval_hours: 24000 }),
  generateComponent('ATA55_03', 'Horizontal Stabilizer Trim Actuator', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 30, cycle_hours: 6500, maintenance_interval_hours: 10000 }),
  generateComponent('ATA55_04', 'Fin Leading Edge', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 12, cycle_hours: 7000, maintenance_interval_hours: 20000 }),
  generateComponent('ATA55_05', 'Tailplane De-Ice Mat', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 25, cycle_hours: 3000, maintenance_interval_hours: 8000 }),
  generateComponent('ATA55_06', 'VTP Tip Light Assembly', '55', 'Stabilizers', 'Stabilizers', 'wing', { temperature: 30, cycle_hours: 4000, maintenance_interval_hours: 6000 }),
];

// Read existing components
const componentsPath = path.join(__dirname, 'components.json');
const existingData = JSON.parse(fs.readFileSync(componentsPath, 'utf-8'));

// Add new components
existingData.components.push(...newComponents);

// Sort by ATA chapter number then component ID for cleanliness
existingData.components.sort((a, b) => {
  const ataA = parseInt(a.ata);
  const ataB = parseInt(b.ata);
  if (ataA !== ataB) return ataA - ataB;
  return a.id.localeCompare(b.id);
});

// Write back
fs.writeFileSync(componentsPath, JSON.stringify(existingData, null, 2) + '\n');

// Print summary
const ataChapters = [...new Set(existingData.components.map(c => c.ata))].sort((a, b) => parseInt(a) - parseInt(b));
console.log(`\n✅ Successfully added ${newComponents.length} new components across ${[...new Set(newComponents.map(c => c.ata))].length} new ATA chapters!`);
console.log(`\nTotal components: ${existingData.components.length}`);
console.log(`Total ATA chapters: ${ataChapters.length}`);
console.log(`\nAll ATA chapters: ${ataChapters.join(', ')}`);
console.log(`\nNew chapters added: 25 (Equipment/Furnishings), 44 (Cabin Systems), 45 (Central Maintenance), 47 (Inert Gas), 53 (Fuselage), 54 (Nacelles/Pylons), 55 (Stabilizers)`);
