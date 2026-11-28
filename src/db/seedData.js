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
      name: 'RK Constructions - Main Site',
      address: 'Main Project Location',
      code: 'RK-SITE-01',
      manager: 'Site Administrator',
      status: 'Active',
      budgetCap: 1500000,
      notes: 'Primary construction site.',
      createdAt: todayStr,
      updatedAt: todayStr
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

  const purchases = [];

  const maintenance = [];

  const milestones = [];

  const googleSheetConfig = {
    sheetUrl: 'https://docs.google.com/spreadsheets/d/1iXtStirG-O0Y-5bx7wW-uLo-r7KXNNGqlTO-0xSsPXg/gviz/tq?tqx=out:csv&sheet=Maintenance',
    sampleGoogleSheetDemoUrl: 'https://docs.google.com/spreadsheets/d/1iXtStirG-O0Y-5bx7wW-uLo-r7KXNNGqlTO-0xSsPXg/edit?usp=sharing',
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
