const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');

function getSeedData() {
  const adminPasswordHash = bcrypt.hashSync(config.ADMIN_DEFAULT_USER.password, 10);
  
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  
  const daysAgo = (d) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - d);
    return dt.toISOString().split('T')[0];
  };

  const sites = [
    {
      id: 'site-1',
      name: 'Saravana Skyline Heights - Tower B',
      address: 'Plot 42, Metro Expressway Junction, Phase 2, Chennai',
      code: 'SRV-TWR-B-2026',
      manager: 'Er. Rajesh Varma',
      status: 'Active',
      budgetCap: 1500000,
      notes: 'Commercial High-Rise 34 Floors with retail podium and 3-level basement parking.',
      createdAt: daysAgo(60),
      updatedAt: daysAgo(5)
    },
    {
      id: 'site-2',
      name: 'Saravana Commercial Complex',
      address: '15, Anna Nagar 2nd Avenue, Chennai',
      code: 'SRV-CC-ANN-2026',
      manager: 'Er. Manoj Sharma',
      status: 'Active',
      budgetCap: 950000,
      notes: 'Multi-tenant Grade-A corporate office building with solar facade.',
      createdAt: daysAgo(45),
      updatedAt: daysAgo(3)
    },
    {
      id: 'site-3',
      name: 'Saravana Green Meadows Luxury Villas',
      address: 'Survey 88, Old Mahabalipuram Road (OMR), Kelambakkam',
      code: 'SRV-GM-OMR-2026',
      manager: 'Er. K. Suresh',
      status: 'Active',
      budgetCap: 1200000,
      notes: 'Gated community of 48 premium independent luxury villas with clubhouse.',
      createdAt: daysAgo(30),
      updatedAt: daysAgo(1)
    }
  ];

  const categories = [
    {
      id: 'cat-cement',
      name: 'Cement & Concrete',
      description: 'OPC 53 Grade, PPC, RMC mixes and curing chemicals',
      budgetCap: 250000,
      color: '#4f46e5',
      icon: 'fa-cube',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-steel',
      name: 'Steel & TMT Bars',
      description: 'Fe550D TMT Rebars, binding wires, structural angles',
      budgetCap: 350000,
      color: '#0284c7',
      icon: 'fa-cubes-stacked',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-bricks',
      name: 'Bricks & Masonry',
      description: 'Fly ash bricks, red clay bricks, M-sand, plastering sand',
      budgetCap: 150000,
      color: '#ea580c',
      icon: 'fa-trowel-bricks',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-labor',
      name: 'Daily Labor Wages',
      description: 'Wages for masons, bar benders, carpenters & general laborers',
      budgetCap: 300000,
      color: '#16a34a',
      icon: 'fa-people-group',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-electrical',
      name: 'Electrical & Wiring',
      description: 'Conduits, copper wires, distribution boards, switchgear',
      budgetCap: 120000,
      color: '#eab308',
      icon: 'fa-bolt',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-plumbing',
      name: 'Plumbing & Sanitary',
      description: 'CPVC & UPVC pipes, drainage fittings, water pump fittings',
      budgetCap: 100000,
      color: '#06b6d4',
      icon: 'fa-faucet-drip',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-machinery',
      name: 'Machinery & Equipment Rental',
      description: 'JCB, Crane hire, concrete vibrator, generator rental & diesel',
      budgetCap: 180000,
      color: '#8b5cf6',
      icon: 'fa-truck-front',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-safety',
      name: 'Site Safety & PPE',
      description: 'Hard helmets, safety harnesses, boots, caution signage, first-aid',
      budgetCap: 50000,
      color: '#ef4444',
      icon: 'fa-helmet-safety',
      isDefault: true,
      createdAt: daysAgo(30)
    },
    {
      id: 'cat-misc',
      name: 'Site Refreshments & Misc',
      description: 'Drinking water canisters, tea/refreshments, stationery, gate petty cash',
      budgetCap: 40000,
      color: '#64748b',
      icon: 'fa-mug-hot',
      isDefault: true,
      createdAt: daysAgo(30)
    }
  ];

  const purchases = [
    {
      id: 'pur-1001',
      siteId: 'site-1',
      vendor: 'UltraTech Cement Agency - Depot 4',
      categoryId: 'cat-cement',
      amount: 48500,
      paymentMethod: 'GPay',
      payerName: 'Ramesh Kumar',
      payerPhone: '+91 98765 43210',
      date: todayStr,
      invoiceNo: 'UTC-2026/8941',
      notes: '120 bags 53 Grade OPC for 3rd-floor slab concreting work.',
      receiptFile: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'pur-1002',
      siteId: 'site-1',
      vendor: 'Local M-Sand Quarry Supply',
      categoryId: 'cat-bricks',
      amount: 14200,
      paymentMethod: 'Cash',
      payerName: 'Suresh Patil (Supervisor)',
      payerPhone: '+91 98220 11234',
      date: todayStr,
      invoiceNo: 'CASH-REC-014',
      notes: '2 brass washed manufactured sand delivered for external plaster.',
      receiptFile: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'pur-1003',
      siteId: 'site-1',
      vendor: 'Daily Mason Guild (Gang 2)',
      categoryId: 'cat-labor',
      amount: 18400,
      paymentMethod: 'Cash',
      payerName: 'Suresh Patil (Supervisor)',
      payerPhone: '+91 98220 11234',
      date: daysAgo(1),
      invoiceNo: 'WAGE-WK45-D2',
      notes: 'Day wage payout for 8 masons and 12 helpers for shear wall shuttering.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: 'pur-1004',
      siteId: 'site-1',
      vendor: 'Tata Tiscon Dealership - Metro Steel Corp',
      categoryId: 'cat-steel',
      amount: 112000,
      paymentMethod: 'GPay',
      payerName: 'Er. Manoj Sharma (Site Engg)',
      payerPhone: '+91 97112 55432',
      date: daysAgo(2),
      invoiceNo: 'TISCON-INV-4412',
      notes: '2.5 Metric Ton 16mm & 12mm Fe550D rebar bundle for column reinforcement.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 172800000).toISOString(),
      updatedAt: new Date(Date.now() - 172800000).toISOString()
    },
    {
      id: 'pur-1005',
      siteId: 'site-1',
      vendor: 'Indian Oil Petrol Pump #7',
      categoryId: 'cat-machinery',
      amount: 12500,
      paymentMethod: 'GPay',
      payerName: 'Dinesh (Crane Operator)',
      payerPhone: '+91 94001 88990',
      date: daysAgo(3),
      invoiceNo: 'IOC-SLIP-771',
      notes: '140 liters high-speed diesel for tower crane and backup generator.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 259200000).toISOString(),
      updatedAt: new Date(Date.now() - 259200000).toISOString()
    },
    {
      id: 'pur-1006',
      siteId: 'site-2',
      vendor: 'Havells Electrical Point',
      categoryId: 'cat-electrical',
      amount: 22800,
      paymentMethod: 'GPay',
      payerName: 'Ramesh Kumar',
      payerPhone: '+91 98765 43210',
      date: daysAgo(4),
      invoiceNo: 'HVL-RET-299',
      notes: 'Heavy duty 25mm PVC conduits (60 lengths), junction boxes, draw wires.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 345600000).toISOString(),
      updatedAt: new Date(Date.now() - 345600000).toISOString()
    },
    {
      id: 'pur-1007',
      siteId: 'site-2',
      vendor: 'Supreme Piping Hardware Store',
      categoryId: 'cat-plumbing',
      amount: 16750,
      paymentMethod: 'Cash',
      payerName: 'Suresh Patil (Supervisor)',
      payerPhone: '+91 98220 11234',
      date: daysAgo(5),
      invoiceNo: 'SUP-BILL-1082',
      notes: 'CPVC fittings, solvent cement, 4-inch SWR pipes for duct A shaft.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 432000000).toISOString(),
      updatedAt: new Date(Date.now() - 432000000).toISOString()
    },
    {
      id: 'pur-1008',
      siteId: 'site-2',
      vendor: 'Safety First Industrial Supplies',
      categoryId: 'cat-safety',
      amount: 8600,
      paymentMethod: 'GPay',
      payerName: 'Er. Manoj Sharma (Site Engg)',
      payerPhone: '+91 97112 55432',
      date: daysAgo(7),
      invoiceNo: 'SF-IND-883',
      notes: '15 ISI marked yellow safety helmets, 10 reflective jackets, 4 harness ropes.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 604800000).toISOString(),
      updatedAt: new Date(Date.now() - 604800000).toISOString()
    },
    {
      id: 'pur-1009',
      siteId: 'site-3',
      vendor: 'Bismillah Drinking Water & Tea Stall',
      categoryId: 'cat-misc',
      amount: 3200,
      paymentMethod: 'Cash',
      payerName: 'Suresh Patil (Supervisor)',
      payerPhone: '+91 98220 11234',
      date: daysAgo(8),
      invoiceNo: 'PETTY-089',
      notes: '20L bubbletop drinking water cans (40 units) and worker afternoon tea tokens.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 691200000).toISOString(),
      updatedAt: new Date(Date.now() - 691200000).toISOString()
    },
    {
      id: 'pur-1010',
      siteId: 'site-3',
      vendor: 'UltraTech ReadyMix Plant',
      categoryId: 'cat-cement',
      amount: 98000,
      paymentMethod: 'GPay',
      payerName: 'Er. Manoj Sharma (Site Engg)',
      payerPhone: '+91 97112 55432',
      date: daysAgo(10),
      invoiceNo: 'RMC-SLIP-4509',
      notes: 'M25 grade ready mix concrete (2 transit mixers) for podium slab.',
      receiptFile: null,
      createdAt: new Date(Date.now() - 864000000).toISOString(),
      updatedAt: new Date(Date.now() - 864000000).toISOString()
    }
  ];

  const maintenance = [
    {
      id: 'maint-01',
      equipmentName: 'JCB 3DX EcoXcellence Excavator',
      assetCode: 'EQ-EXC-01',
      serviceType: 'Hydraulic System & Engine Oil Replacement',
      scheduledDate: todayStr,
      completedDate: null,
      status: 'In Progress',
      cost: 16500,
      technician: 'Laxman Auto Earthmovers & Engg',
      notes: 'Hydraulic hose inspection, primary oil filter change, greasing boom pin.',
      googleSheetRowId: 'GS-ROW-101',
      createdAt: daysAgo(2)
    },
    {
      id: 'maint-02',
      equipmentName: 'Schwing Stetter Concrete Mixer M1',
      assetCode: 'EQ-MIX-02',
      serviceType: 'Drum Gear & Belt Drive Inspection',
      scheduledDate: daysAgo(4),
      completedDate: daysAgo(3),
      status: 'Completed',
      cost: 7200,
      technician: 'Reliable Machine Works',
      notes: 'Drum gear teeth aligned, dual V-belts tension adjusted, greased.',
      googleSheetRowId: 'GS-ROW-102',
      createdAt: daysAgo(7)
    },
    {
      id: 'maint-03',
      equipmentName: 'Mahindra 40kVA Diesel Generator Set',
      assetCode: 'EQ-GEN-03',
      serviceType: '500-Hour Scheduled Servicing & Battery Check',
      scheduledDate: daysAgo(1),
      completedDate: null,
      status: 'Overdue',
      cost: 9500,
      technician: 'PowerTech DG Care Services',
      notes: 'Coolant flush needed, alternator belt replacement, electrolyte top up.',
      googleSheetRowId: 'GS-ROW-103',
      createdAt: daysAgo(10)
    },
    {
      id: 'maint-04',
      equipmentName: 'Tower Crane - Alpha 40m Boom',
      assetCode: 'EQ-CRN-04',
      serviceType: 'Wire Rope Inspection & Load Cell Calibration',
      scheduledDate: daysAgo(-3), // 3 days in future
      completedDate: null,
      status: 'Scheduled',
      cost: 22000,
      technician: 'National Crane Rigging & Safety Ltd',
      notes: 'Mandatory third-party structural and hoist wire safety certification.',
      googleSheetRowId: 'GS-ROW-104',
      createdAt: daysAgo(1)
    },
    {
      id: 'maint-05',
      equipmentName: 'High-Frequency Concrete Needle Vibrators (Set of 3)',
      assetCode: 'EQ-VIB-05',
      serviceType: 'Armature Bearing & Flexible Shaft Lubrication',
      scheduledDate: daysAgo(6),
      completedDate: daysAgo(5),
      status: 'Completed',
      cost: 3800,
      technician: 'Site In-house Mechanical Foreman',
      notes: 'Replaced carbon brushes and serviced drive couplings.',
      googleSheetRowId: 'GS-ROW-105',
      createdAt: daysAgo(8)
    }
  ];

  const milestones = [
    {
      id: 'ms-1',
      phaseName: 'Foundation & Substructure',
      description: 'Piling, pile caps, raft slab and basement retaining walls',
      targetDate: '2026-05-30',
      progressPercent: 100,
      status: 'Completed',
      leadEngineer: 'Er. Rajesh Varma'
    },
    {
      id: 'ms-2',
      phaseName: 'RCC Superstructure (Floors 1 - 7)',
      description: 'Columns, shear walls, beams and post-tensioned floor slabs',
      targetDate: '2026-11-30',
      progressPercent: 88,
      status: 'In Progress',
      leadEngineer: 'Er. Manoj Sharma'
    },
    {
      id: 'ms-3',
      phaseName: 'Brick Masonry & External Plaster',
      description: 'Fly ash perimeter brick walls, inner partitions and rough plaster coat',
      targetDate: '2027-01-15',
      progressPercent: 62,
      status: 'In Progress',
      leadEngineer: 'Suresh Patil'
    },
    {
      id: 'ms-4',
      phaseName: 'MEP (Mechanical, Electrical, Plumbing)',
      description: 'Vertical plumbing risers, electrical conduits, fire suppression lines',
      targetDate: '2027-02-28',
      progressPercent: 42,
      status: 'In Progress',
      leadEngineer: 'Er. Manoj Sharma'
    },
    {
      id: 'ms-5',
      phaseName: 'Interior Flooring, Tiling & Finishing',
      description: 'Vitrified tiles, door frames, wall putty and primer coats',
      targetDate: '2027-04-30',
      progressPercent: 18,
      status: 'Scheduled',
      leadEngineer: 'Er. Rajesh Varma'
    },
    {
      id: 'ms-6',
      phaseName: 'Facade Glazing, Testing & Final Handover',
      description: 'Curtain wall glass, lift commissioning, municipal occupancy audit',
      targetDate: '2027-06-30',
      progressPercent: 5,
      status: 'Scheduled',
      leadEngineer: 'Er. Rajesh Varma'
    }
  ];

  const googleSheetConfig = {
    sheetUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR-SampleConstructionServiceListSheet/pub?output=csv',
    sampleGoogleSheetDemoUrl: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit?usp=sharing',
    lastSyncTime: new Date().toISOString(),
    lastSyncStatus: 'Ready / Standby',
    autoSyncEnabled: false,
    syncIntervalMinutes: 60,
    columnMapping: {
      equipmentName: 'Equipment Name',
      assetCode: 'Asset Code',
      serviceType: 'Service Description',
      scheduledDate: 'Schedule Date',
      status: 'Status',
      cost: 'Estimated Cost',
      technician: 'Technician / Vendor'
    }
  };

  const auditLogs = [
    {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      type: 'SYSTEM_INIT',
      level: 'INFO',
      message: 'Construction Site Management System initialized with verified seed schema.',
      ip: '127.0.0.1',
      user: 'SYSTEM'
    }
  ];

  return {
    users: [
      {
        id: 'usr-admin-01',
        username: config.ADMIN_DEFAULT_USER.username,
        passwordHash: adminPasswordHash,
        fullName: config.ADMIN_DEFAULT_USER.fullName,
        email: config.ADMIN_DEFAULT_USER.email,
        role: config.ADMIN_DEFAULT_USER.role,
        createdAt: daysAgo(30),
        lastLogin: null
      }
    ],
    sessions: [],
    categories,
    purchases,
    maintenance,
    milestones,
    googleSheetConfig,
    auditLogs,
    sites
  };
}

module.exports = { getSeedData };
