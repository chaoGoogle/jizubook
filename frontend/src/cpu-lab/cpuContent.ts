export type ModuleId =
  | 'overview'
  | 'controller'
  | 'alu'
  | 'registers'
  | 'cache'
  | 'bus';

export type LayerId =
  | 'Layer_IHS'
  | 'Layer_Substrate'
  | 'Layer_Die'
  | 'Layer_InternalCircuit'
  | 'Layer_Pins';

export type BadgeColor = 'teal' | 'lime' | 'amber' | 'purple';

export type BadgeIconKey =
  | 'cpu'
  | 'calc'
  | 'register'
  | 'cache'
  | 'clock'
  | 'decode'
  | 'bus'
  | 'shield'
  | 'layers'
  | 'zap';

export interface InfoFeatureItem {
  label: string;
  desc: string;
  color: BadgeColor;
  icon: BadgeIconKey;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface InfoPanelContent {
  id: string;
  navLabel: string;
  title: string;
  description: string;
  componentsHeading: string;
  components: InfoFeatureItem[];
  principleHeading: string;
  principle: string;
  highlightLayers: LayerId[];
  camera: CameraPreset;
}

export interface LayerCalloutMeta {
  id: LayerId;
  label: string;
  info: InfoPanelContent;
}

export const DEFAULT_CAMERA: CameraPreset = {
  position: [0.35, 2.55, 6.95],
  target: [-0.08, 0.25, 0],
};

export const SIDEBAR_MODULES: Record<ModuleId, InfoPanelContent> = {
  overview: {
    id: 'overview',
    navLabel: 'CPU 总览',
    title: 'CPU（中央处理器）',
    description:
      'CPU 是计算机的核心部件，负责执行程序指令、进行运算和控制整个系统的工作。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: '控制器',
        desc: '指挥各部件工作',
        color: 'teal',
        icon: 'cpu',
      },
      {
        label: '运算器',
        desc: '执行算术和逻辑运算',
        color: 'lime',
        icon: 'calc',
      },
      {
        label: '寄存器',
        desc: '存储临时数据',
        color: 'amber',
        icon: 'register',
      },
      {
        label: '缓存',
        desc: '提高访问速度',
        color: 'purple',
        icon: 'cache',
      },
    ],
    principleHeading: '工作原理：',
    principle: '按照指令周期，完成取指、译码、执行、访存、写回等步骤。',
    highlightLayers: [],
    camera: DEFAULT_CAMERA,
  },

  controller: {
    id: 'controller',
    navLabel: '控制器',
    title: '控制器（CU）',
    description:
      '控制器是计算机的神经中枢，负责从内存取出指令、译码分析，并向各部件发出时序控制信号。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: '程序计数器',
        desc: '存放下一条指令地址（PC）',
        color: 'teal',
        icon: 'clock',
      },
      {
        label: '指令寄存器',
        desc: '暂存当前正在执行的指令（IR）',
        color: 'lime',
        icon: 'register',
      },
      {
        label: '指令译码器',
        desc: '解析操作码并产生控制信号',
        color: 'amber',
        icon: 'decode',
      },
      {
        label: '时序发生器',
        desc: '提供节拍脉冲协调同步运行',
        color: 'purple',
        icon: 'zap',
      },
    ],
    principleHeading: '工作原理：',
    principle:
      '依据时钟节拍依次驱动取指与译码，通过微程序或硬布线逻辑产生微操作控制信号。',
    highlightLayers: ['Layer_Die', 'Layer_InternalCircuit'],
    camera: {
      position: [1.65, 2.25, 5.2],
      target: [0, 0.35, 0],
    },
  },

  alu: {
    id: 'alu',
    navLabel: '运算器 (ALU)',
    title: '运算器（ALU）',
    description:
      '算术逻辑单元是 CPU 执行数据加工的核心部件，承担定点数、浮点数及布尔逻辑运算任务。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: '加法器核心',
        desc: '实现先行进位高速加减运算',
        color: 'teal',
        icon: 'calc',
      },
      {
        label: '逻辑运算门',
        desc: '执行与、或、非、异或位操作',
        color: 'lime',
        icon: 'cpu',
      },
      {
        label: '桶形移位器',
        desc: '单周期完成算术与循环移位',
        color: 'amber',
        icon: 'zap',
      },
      {
        label: '状态标志位',
        desc: '记录进位、溢出、零与符号位',
        color: 'purple',
        icon: 'shield',
      },
    ],
    principleHeading: '工作原理：',
    principle:
      '接收来自寄存器组的操作数与控制信号，经组合逻辑电路计算后输出结果并刷新标志寄存器。',
    highlightLayers: ['Layer_Die'],
    camera: {
      position: [-1.45, 2.45, 4.95],
      target: [0, 0.48, 0],
    },
  },

  registers: {
    id: 'registers',
    navLabel: '寄存器组',
    title: '寄存器组（Registers）',
    description:
      '位于 CPU 硅片内部的高速存储单元，与主频同步工作，用于暂存指令、地址与运算中间结果。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: '通用寄存器',
        desc: '存放操作数、变址与中间结果',
        color: 'teal',
        icon: 'register',
      },
      {
        label: '地址寄存器',
        desc: '保存访存地址（MAR）与栈指针',
        color: 'lime',
        icon: 'layers',
      },
      {
        label: '数据缓冲器',
        desc: '暂存读写主存数据（MDR）',
        color: 'amber',
        icon: 'cache',
      },
      {
        label: '程序状态字',
        desc: '维护条件码、中断屏蔽与特权级',
        color: 'purple',
        icon: 'shield',
      },
    ],
    principleHeading: '工作原理：',
    principle:
      '由触发器阵列构成，支持单时钟周期多端口并行读写，直接为 ALU 流水线供给高速数据。',
    highlightLayers: ['Layer_Die', 'Layer_InternalCircuit'],
    camera: {
      position: [1.35, 1.95, 5.15],
      target: [0, 0.15, 0],
    },
  },

  cache: {
    id: 'cache',
    navLabel: '缓存 (Cache)',
    title: '高速缓存（Cache）',
    description:
      '采用 SRAM 工艺构建在 CPU 内部的多级缓存体系，用于弥合处理器与主存之间的速度鸿沟。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: 'L1 指令/数据',
        desc: '核心独占，纳秒级超低延迟',
        color: 'teal',
        icon: 'zap',
      },
      {
        label: 'L2 二级缓存',
        desc: '容量适中，兼顾命中率与速度',
        color: 'lime',
        icon: 'layers',
      },
      {
        label: 'L3 共享缓存',
        desc: '多核共享，降低跨核通信开销',
        color: 'amber',
        icon: 'cache',
      },
      {
        label: '一致性协议',
        desc: '通过 MESI 保障多核数据同步',
        color: 'purple',
        icon: 'shield',
      },
    ],
    principleHeading: '工作原理：',
    principle:
      '利用程序的时间局部性与空间局部性，按组相联映射预取热点数据块，命中时免去主存等待。',
    highlightLayers: ['Layer_Die', 'Layer_Substrate'],
    camera: {
      position: [-0.85, 2.75, 5.45],
      target: [0, 0.72, 0],
    },
  },

  bus: {
    id: 'bus',
    navLabel: '总线接口',
    title: '总线接口单元（BIU）',
    description:
      '连接 CPU 核心与封装基板、金属引脚及外部主板的通信桥梁，负责地址、数据与控制信号传输。',
    componentsHeading: '主要组成：',
    components: [
      {
        label: '数据总线',
        desc: '双向并行传输指令与操作数据',
        color: 'teal',
        icon: 'bus',
      },
      {
        label: '地址总线',
        desc: '单向输出访存与 I/O 寻址空间',
        color: 'lime',
        icon: 'layers',
      },
      {
        label: '控制总线',
        desc: '传递读写选通、时钟与中断请求',
        color: 'amber',
        icon: 'clock',
      },
      {
        label: '封装引脚阵列',
        desc: '通过 LGA/PGA 触点接入主板插槽',
        color: 'purple',
        icon: 'cpu',
      },
    ],
    principleHeading: '工作原理：',
    principle:
      '经由内部电路与封装基板布线将信号引出至金属引脚，通过主板内存总线与 PCIe 通道高速互联。',
    highlightLayers: ['Layer_Substrate', 'Layer_InternalCircuit', 'Layer_Pins'],
    camera: {
      position: [1.55, 1.35, 5.8],
      target: [0, -0.45, 0],
    },
  },
};

export const SIDEBAR_ORDER: ModuleId[] = [
  'overview',
  'controller',
  'alu',
  'registers',
  'cache',
  'bus',
];

export const LAYER_CALLOUTS: LayerCalloutMeta[] = [
  {
    id: 'Layer_IHS',
    label: '散热盖',
    info: {
      id: 'layer-ihs',
      navLabel: '散热盖',
      title: '散热盖（IHS）',
      description:
        '集成散热顶盖采用镀镍无氧铜制成，保护脆弱的硅晶圆并将核心热量均匀传导至散热器。',
      componentsHeading: '结构特性：',
      components: [
        {
          label: '镀镍铜顶盖',
          desc: '高导热系数且抗氧化耐腐蚀',
          color: 'teal',
          icon: 'shield',
        },
        {
          label: '导热界面材料',
          desc: '钎焊或硅脂紧密贴合硅片表面',
          color: 'lime',
          icon: 'zap',
        },
        {
          label: '机械抗压翼缘',
          desc: '分散散热扣具下压力防止压碎',
          color: 'amber',
          icon: 'layers',
        },
        {
          label: '激光丝印标识',
          desc: '刻印型号、主频与封装批次号',
          color: 'purple',
          icon: 'cpu',
        },
      ],
      principleHeading: '工作原理：',
      principle:
        '通过扩大热传导截面积降低单位热流密度，将百瓦级核心功耗高效导出至风冷或水冷冷头。',
      highlightLayers: ['Layer_IHS'],
      camera: {
        position: [0.45, 3.1, 5.4],
        target: [0, 1.35, 0],
      },
    },
  },
  {
    id: 'Layer_Substrate',
    label: '封装基板',
    info: {
      id: 'layer-substrate',
      navLabel: '封装基板',
      title: '封装基板（Substrate）',
      description:
        '多层高密度有机印制电路板，承托硅片并实现微米级芯片焊球到毫米级主板触点的扇出布线。',
      componentsHeading: '结构特性：',
      components: [
        {
          label: '多层铜箔走线',
          desc: '十余层内部信号与电源接地层',
          color: 'teal',
          icon: 'bus',
        },
        {
          label: '去耦贴片电容',
          desc: '滤除高频电源纹波保障供电纯净',
          color: 'lime',
          icon: 'zap',
        },
        {
          label: '倒装焊球阵列',
          desc: 'Flip-Chip 工艺低电感直连硅片',
          color: 'amber',
          icon: 'layers',
        },
        {
          label: '防呆定位缺口',
          desc: '匹配主板插槽防插反机械卡槽',
          color: 'purple',
          icon: 'shield',
        },
      ],
      principleHeading: '工作原理：',
      principle:
        '通过微盲孔与差分阻抗匹配走线，将硅片上的数千条高速信号与大电流供电稳定扇出。',
      highlightLayers: ['Layer_Substrate'],
      camera: {
        position: [0.6, 2.55, 5.3],
        target: [0, 0.85, 0],
      },
    },
  },
  {
    id: 'Layer_Die',
    label: '硅片 (Die)',
    info: {
      id: 'layer-die',
      navLabel: '硅片 (Die)',
      title: '硅片（Silicon Die）',
      description:
        '由高纯度单晶硅晶圆经极紫外光刻工艺切割而成，集成数十亿至数百亿个纳米级晶体管。',
      componentsHeading: '核心功能区：',
      components: [
        {
          label: '多核执行引擎',
          desc: '集成控制器、ALU 与乱序发射单元',
          color: 'teal',
          icon: 'cpu',
        },
        {
          label: '片上高速缓存',
          desc: '大面积高密度 SRAM 阵列区',
          color: 'lime',
          icon: 'cache',
        },
        {
          label: '环形/网格互连',
          desc: '高带宽片上网络串联所有核心',
          color: 'amber',
          icon: 'bus',
        },
        {
          label: '内存与 I/O 控',
          desc: '集成 DDR 控制器与 PCIe 根复合体',
          color: 'purple',
          icon: 'register',
        },
      ],
      principleHeading: '工作原理：',
      principle:
        '晶体管在 GHz 级高频时钟脉冲驱动下高速开关翻转，完成二进制指令的逻辑门级运算。',
      highlightLayers: ['Layer_Die'],
      camera: {
        position: [0.25, 2.35, 4.9],
        target: [0, 0.35, 0],
      },
    },
  },
  {
    id: 'Layer_InternalCircuit',
    label: '内部电路',
    info: {
      id: 'layer-internal',
      navLabel: '内部电路',
      title: '内部电路与互连层',
      description:
        '位于硅片与底层接口之间的高密度供电稳压、互连桥接及微架构封装支撑模块。',
      componentsHeading: '结构特性：',
      components: [
        {
          label: '片内稳压网络',
          desc: '为各核心与缓存独立动态调压',
          color: 'teal',
          icon: 'zap',
        },
        {
          label: '高速互连桥接',
          desc: '支持多芯粒（Chiplet）低延迟互联',
          color: 'lime',
          icon: 'bus',
        },
        {
          label: '时钟分发树',
          desc: '均衡全局时钟偏斜确保严格同步',
          color: 'amber',
          icon: 'clock',
        },
        {
          label: '热敏传感阵列',
          desc: '实时监测热点温度触发睿频调控',
          color: 'purple',
          icon: 'shield',
        },
      ],
      principleHeading: '工作原理：',
      principle:
        '统筹分配大电流低电压供电与高频时钟信号，保障数千条数据通路在高速切换下的信号完整性。',
      highlightLayers: ['Layer_InternalCircuit'],
      camera: {
        position: [0.55, 1.85, 5.2],
        target: [0, -0.2, 0],
      },
    },
  },
  {
    id: 'Layer_Pins',
    label: '金属引脚',
    info: {
      id: 'layer-pins',
      navLabel: '金属引脚',
      title: '金属引脚阵列（Pins / Contacts）',
      description:
        '位于处理器底部的镀金电气接口阵列，是 CPU 与主板插槽建立供电与高速通信的物理界面。',
      componentsHeading: '接口分类：',
      components: [
        {
          label: '镀金导电触点',
          desc: '极低接触电阻且耐插拔抗氧化',
          color: 'teal',
          icon: 'zap',
        },
        {
          label: 'LGA / PGA 形态',
          desc: '平面触点或针脚阵列对接主板座',
          color: 'lime',
          icon: 'layers',
        },
        {
          label: '供电与地线组',
          desc: '占比过半以承载百安培峰值电流',
          color: 'amber',
          icon: 'shield',
        },
        {
          label: '差分信号通道',
          desc: '直连内存插槽、显卡与南桥芯片组',
          color: 'purple',
          icon: 'bus',
        },
      ],
      principleHeading: '工作原理：',
      principle:
        '装入主板插座并压紧扣具后形成稳定弹性接触，为系统总线、内存与供电模块提供可靠通路。',
      highlightLayers: ['Layer_Pins'],
      camera: {
        position: [0.85, 1.15, 5.4],
        target: [0, -0.78, 0],
      },
    },
  },
];

export const MOTHERBOARD_MODAL_DATA = {
  title: 'CPU 在主板中的安装与总线互联',
  subtitle: 'LGA / PGA 插槽定位 · 高速直连通道 · 系统总线拓扑',
  sections: [
    {
      title: 'LGA / PGA 插槽安装规范',
      badge: '物理接口',
      color: 'teal' as BadgeColor,
      text: '现代桌面处理器普遍采用 LGA（栅格阵列触点，针脚在主板底座）或 PGA（插针网格阵列，针脚在 CPU 底部）封装。安装时需对齐 CPU 边角的金色三角标记与插槽防呆缺口，轻放后扣紧金属压杆以确保上千个触点均匀导通。',
    },
    {
      title: '双通道内存总线直连（IMC）',
      badge: '内存通道',
      color: 'lime' as BadgeColor,
      text: 'CPU 硅片内集成的内存控制器直接通过主板上的等长蛇形走线连接 DDR4 / DDR5 内存插槽，跳过传统北桥瓶颈，显著降低访存延迟并成倍提升数据吞吐带宽。',
    },
    {
      title: 'PCIe 高速直连通道',
      badge: '显卡 / NVMe',
      color: 'amber' as BadgeColor,
      text: '处理器直接提供 16 至 20 条高速 PCIe 通道（如 PCIe 4.0 / 5.0），点对点直连独立显卡插槽（x16）与主 M.2 NVMe 固态硬盘（x4），保障图形渲染与海量数据加载的极速响应。',
    },
    {
      title: '芯片组直连总线（DMI / FCH）',
      badge: '南桥扩展',
      color: 'purple' as BadgeColor,
      text: 'CPU 通过专用高速串行链路（如 DMI 总线）与主板芯片组（PCH）相连，由芯片组统筹管理 SATA 存储、USB 外设、网卡、声卡及 BIOS 固件等低速 I/O 设备。',
    },
  ],
};
