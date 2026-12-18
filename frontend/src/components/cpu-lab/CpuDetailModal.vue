<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import type { LayerId, ModuleId } from '@/cpu-lab/cpuContent';
import CpuLabIcon from './CpuLabIcon.vue';

export type DetailTabId = ModuleId | LayerId;

type VisualMode = 'photo' | 'floorplan';

interface SubBlock {
  id: string;
  label: string;
  shortLabel: string;
  subText?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  pattern?: 'cells' | 'grid' | 'stripes' | 'waves' | 'pins' | 'none';
  role: string;
  signalPath: string;
  examPoint: string;
}

interface TraceLine {
  d: string;
  color: string;
  dashed?: boolean;
  label?: string;
  lx?: number;
  ly?: number;
}

interface DetailSpec {
  id: DetailTabId;
  group: 'layer' | 'module';
  visualMode: VisualMode;
  tabLabel: string;
  title: string;
  subtitle: string;
  diagramTitle: string;
  imageUrl: string;
  imageAlt: string;
  specs: { label: string; value: string }[];
  blocks: SubBlock[];
  traces?: TraceLine[];
}

const FALLBACK_DIE_IMAGE = '/images/layers/layer_die.png?v=1';

const LAYER_IMAGES = {
  ihs: '/images/layers/layer_ihs.png?v=1',
  substrate: '/images/layers/layer_substrate.png?v=1',
  die: '/images/layers/layer_die.jpg?v=2',
  internalCircuit: '/images/layers/layer_internal_circuit.png?v=1',
  pins: '/images/layers/layer_pins.png?v=1',
  overview: '/images/layers/layer_overview.png?v=1',
  controller: '/images/layers/layer_controller.jpg?v=2',
  alu: '/images/layers/layer_alu.jpg?v=2',
  registers: '/images/layers/layer_registers.jpg?v=2',
  cache: '/images/layers/layer_cache.jpg?v=2',
  bus: '/images/layers/layer_bus.jpg?v=2',
} as const;

const DETAIL_SPECS: Record<DetailTabId, DetailSpec> = {
  Layer_IHS: {
    id: 'Layer_IHS',
    group: 'layer',
    visualMode: 'photo',
    tabLabel: '散热盖 (IHS)',
    title: '散热盖（IHS）物理剖面与热传导结构',
    subtitle: '镀镍紫铜一体化均热顶盖，承担热扩散与硅片机械保护双重职责',
    diagramTitle: '3D 实拍展开图 · 点击不同分区查看讲解',
    imageUrl: LAYER_IMAGES.ihs,
    imageAlt: 'CPU 散热盖（IHS）3D 实拍特写图',
    specs: [
      { label: '核心材质', value: '镀镍无氧紫铜 (Ni-Plated Cu)' },
      { label: '导热介质', value: 'STIM 钎焊 / 高导热硅脂' },
      { label: '关键作用', value: '均热扩面 + 抗压保护 Die' },
    ],
    blocks: [
      {
        id: 'ihs-top',
        label: '镀镍镜面顶盖与蚀刻标识',
        shortLabel: '镀镍紫铜顶盖',
        x: 270,
        y: 120,
        w: 420,
        h: 220,
        accent: '#cbd5e1',
        role: '与外部风冷/水冷散热器底座直接贴合，镀镍层防止紫铜氧化并提升表面平整度，顶部激光蚀刻型号标识。',
        signalPath: '顶盖表面 → 硅脂 → 散热器冷头/热管 → 空气对流',
        examPoint: '扩大微小 Die 的有效散热面积，降低单位面积热流密度。',
      },
      {
        id: 'ihs-flange',
        label: '两侧翼耳与四周定位凸缘',
        shortLabel: '机械凸缘 / 翼耳',
        x: 135,
        y: 280,
        w: 165,
        h: 190,
        accent: '#38bdf8',
        role: '承接主板插槽压杆（ILM）下压力，避免硅片直接承受不均匀机械应力而碎裂。',
        signalPath: '主板 ILM 扣具压力 → 凸缘翼耳 → 封装基板边缘',
        examPoint: '现代桌面 CPU 普遍带 IHS，移动端常采用裸 Die 以压缩厚度。',
      },
      {
        id: 'ihs-tim',
        label: '内腔导热界面层（STIM / TIM）',
        shortLabel: '导热界面层 (TIM)',
        x: 645,
        y: 270,
        w: 175,
        h: 195,
        accent: '#7dd3fc',
        role: '位于顶盖内底与硅片背面之间，填充微米级空隙并消除空气热阻。',
        signalPath: '硅片热点 (Die) → STIM 焊料层 → IHS 铜芯',
        examPoint: '铟基钎焊（STIM）热导率远高于普通硅脂，可显著降低满载核心温度。',
      },
      {
        id: 'ihs-die-zone',
        label: '前缘热扩散倒角区',
        shortLabel: '均热倒角边缘',
        x: 295,
        y: 375,
        w: 370,
        h: 155,
        accent: '#f59e0b',
        role: '将硅片中心焦耳热沿高导热紫铜壁快速向四周边缘扩散，平衡整个接触面温度。',
        signalPath: '高频 CMOS 开关功耗 → P = αCV²f → 横向均热扩散',
        examPoint: '动态功耗与电压平方成正比，这也是高频处理器注重散热与降压的原因。',
      },
    ],
  },
  Layer_Substrate: {
    id: 'Layer_Substrate',
    group: 'layer',
    visualMode: 'photo',
    tabLabel: '封装基板',
    title: '多层高密度封装基板（Package Substrate）',
    subtitle: '连接微米级硅片凸点与毫米级主板触点的扇出布线与供电载体',
    diagramTitle: '3D 实拍展开图 · 点击不同分区查看讲解',
    imageUrl: LAYER_IMAGES.substrate,
    imageAlt: 'CPU 多层封装基板 3D 实拍特写图',
    specs: [
      { label: '层数结构', value: '10~16 层 ABF 味之素积层膜' },
      { label: '核心任务', value: '节距扇出 (Pitch Fan-out)' },
      { label: '供电保障', value: 'MLCC 多层陶瓷去耦电容阵列' },
    ],
    blocks: [
      {
        id: 'sub-c4',
        label: '中心 C4 倒装焊微凸点区',
        shortLabel: '中心 C4 焊球区',
        x: 315,
        y: 165,
        w: 330,
        h: 225,
        accent: '#38bdf8',
        role: '以倒装芯片（Flip-Chip）方式将 Die 底部数千个微凸点直接键合至基板顶层焊盘。',
        signalPath: 'Die 金属互连层 → C4 微凸点 → 基板顶层微孔 (Micro-Via)',
        examPoint: '相比传统金线键合，倒装焊路径更短、寄生电感更低，支持更高主频。',
      },
      {
        id: 'sub-trace',
        label: '高速差分信号扇出走线层',
        shortLabel: '差分信号走线区',
        x: 195,
        y: 78,
        w: 570,
        h: 85,
        accent: '#34d399',
        role: '将高密度信号线扇出展开并做等长蛇形走线，保证高速内存与 PCIe 信号时序同步。',
        signalPath: '核心控制器 → 阻抗匹配差分对 → 边缘触点阵列',
        examPoint: '高速并行总线要求严格等长布线，以防信号偏斜（Skew）。',
      },
      {
        id: 'sub-mlcc',
        label: '外围 MLCC 去耦电容阵列',
        shortLabel: '去耦电容阵列 (MLCC)',
        x: 155,
        y: 195,
        w: 145,
        h: 255,
        accent: '#a78bfa',
        role: '在基板四周就近滤除高频开关噪声，在纳秒级电流突变时瞬间补充电荷。',
        signalPath: 'Vcore 电源轨 ⇄ MLCC 储能滤波 ⇄ GND 参考平面',
        examPoint: '去耦电容越靠近 Die，寄生电感越小，高频稳压效果越好。',
      },
      {
        id: 'sub-pwr',
        label: '电源/接地铜箔与定位孔',
        shortLabel: 'Pin-1 与供电边缘',
        x: 660,
        y: 195,
        w: 150,
        h: 255,
        accent: '#f59e0b',
        role: '提供低阻抗大电流回流通道，降低高频瞬态负载下的电压跌落（Vdroop）。',
        signalPath: '主板 VRM 供电 → 触点电源组 → 基板铜平面 → 核心晶体管',
        examPoint: '现代 CPU 供电具有“低电压（~1V）、大电流（百安级）”特征。',
      },
      {
        id: 'sub-pad',
        label: '前缘 Pin-1 标识与底层接口',
        shortLabel: 'Pin-1 标识 / 触点面',
        x: 245,
        y: 425,
        w: 470,
        h: 115,
        accent: '#eab308',
        role: '金三角 Pin-1 用于防呆定位，底层过孔汇总至镀金触点对接主板插槽。',
        signalPath: '基板底层过孔 → 镀金触点 → 主板 CPU 插槽',
        examPoint: '完成从微米级晶圆世界到毫米级主板 PCB 的物理桥接。',
      },
    ],
  },
  Layer_Die: {
    id: 'Layer_Die',
    group: 'layer',
    visualMode: 'photo',
    tabLabel: '硅片 (Die)',
    title: '单晶硅片（CPU Die）微架构分区图',
    subtitle: '直观区分计算核心、共享 L3 缓存、环形互联、内存控制器与 PCIe 接口',
    diagramTitle: '3D 实拍硅片图 · 点击不同分区查看讲解',
    imageUrl: LAYER_IMAGES.die,
    imageAlt: 'CPU 虹彩单晶硅片微架构分区图',
    specs: [
      { label: '制造工艺', value: '纳米级 FinFET / GAA 晶体管' },
      { label: '核心分区', value: '计算核心 + L2/L3 缓存 + 互联总线' },
      { label: '虹彩成因', value: '微米级金属布线光栅衍射效应' },
    ],
    blocks: [
      {
        id: 'die-core0',
        label: '高性能核心 Core 0',
        shortLabel: 'Core 0 · 超标量核心',
        subText: 'CU + ALU + FPU + L1/L2',
        x: 94,
        y: 74,
        w: 382,
        h: 159,
        accent: '#38bdf8',
        pattern: 'grid',
        role: '完整超标量乱序执行核心，集成取指译码、ALU/FPU、通用寄存器组与私有 L1/L2 缓存。',
        signalPath: 'L1I 取指 → 译码发射 → ALU 执行 → 写回寄存器/L1D',
        examPoint: '单核内部遵循经典取指-译码-执行-访存-写回五级（或更深）流水线。',
      },
      {
        id: 'die-core1',
        label: '高性能核心 Core 1',
        shortLabel: 'Core 1 · 超标量核心',
        subText: 'CU + ALU + FPU + L1/L2',
        x: 484,
        y: 74,
        w: 382,
        h: 159,
        accent: '#22d3ee',
        pattern: 'grid',
        role: '与 Core 0 并行执行独立线程，通过片上缓存一致性协议（MESI）保持共享数据一致。',
        signalPath: 'Core 1 私有缓存 ⇄ 环形总线 ⇄ 共享 L3 缓存',
        examPoint: '多核并行提升吞吐量，但需处理缓存一致性与总线争用问题。',
      },
      {
        id: 'die-l3',
        label: '共享 L3 缓存与环形互联',
        shortLabel: '共享 L3 Cache（高密度 SRAM 阵列）',
        subText: 'Ring Bus 环形高速片上互联 · 占 Die 面积约 30%~40%',
        x: 94,
        y: 238,
        w: 772,
        h: 164,
        accent: '#c084fc',
        pattern: 'cells',
        role: '由高密度 SRAM 构成的大容量末级缓存，占据 Die 约 30%~40% 面积，显著降低主存访问次数。',
        signalPath: '各核 L2 缺失 → Ring Bus 查 L3 → 命中返回 / 缺失转 IMC',
        examPoint: '利用时间局部性与空间局部性，弥补 CPU 与 DRAM 的“存储墙”速度差。',
      },
      {
        id: 'die-imc',
        label: '集成内存控制器（IMC）',
        shortLabel: 'DDR 内存控制器 (IMC)',
        subText: '双/四通道内存读写调度与刷新',
        x: 94,
        y: 407,
        w: 416,
        h: 159,
        accent: '#34d399',
        pattern: 'stripes',
        role: '直接管理多通道 DDR 内存读写时序、地址映射与刷新控制。',
        signalPath: 'L3 缓存行 → IMC 调度队列 → 封装基板 → 主板内存插槽',
        examPoint: '将内存控制器从北桥移入 CPU Die 内部，大幅缩短访存延迟。',
      },
      {
        id: 'die-io',
        label: '系统代理与 PCIe 接口',
        shortLabel: 'System Agent · PCIe / I/O',
        subText: 'PCIe x16 · NVMe · DMI 芯片组总线',
        x: 518,
        y: 407,
        w: 348,
        h: 159,
        accent: '#f59e0b',
        pattern: 'pins',
        role: '汇聚高速 PCIe 通道、DMI 芯片组总线与时钟/电源管理单元（PCU）。',
        signalPath: '核心数据 → System Agent → PCIe 显卡 / NVMe / 南桥芯片组',
        examPoint: '负责片内总线与外部高速 I/O 总线之间的协议转换与仲裁。',
      },
    ],
    traces: [
      { d: 'M 266 264 L 266 298', color: '#38bdf8' },
      { d: 'M 694 264 L 694 298', color: '#22d3ee' },
      { d: 'M 266 418 L 266 452', color: '#34d399' },
      { d: 'M 694 418 L 694 452', color: '#f59e0b' },
      { d: 'M 464 169 L 496 169', color: '#c084fc', dashed: true },
    ],
  },
  Layer_InternalCircuit: {
    id: 'Layer_InternalCircuit',
    group: 'layer',
    visualMode: 'photo',
    tabLabel: '内部电路',
    title: '内部互连电路与微电子支撑层',
    subtitle: '加厚磨砂黑倒角外框内封装 180+ 立体硅芯片、电容、电感与铜金微总线',
    diagramTitle: '3D 实拍展开图 · 点击不同分区查看讲解',
    imageUrl: LAYER_IMAGES.internalCircuit,
    imageAlt: 'CPU 内部电路与 3D 微元器件 3D 实拍特写图',
    specs: [
      { label: '核心功能', value: '时钟树分配 + 电源完整性 + 信号桥接' },
      { label: '互联带宽', value: '数百 GB/s 级片内高宽带通道' },
      { label: '典型器件', value: 'FIVR 调压模块 / 硅中介层 / 滤波网络' },
    ],
    blocks: [
      {
        id: 'ic-bus',
        label: '核心硅芯片与微总线区',
        shortLabel: 'IC 芯片与铜金总线',
        x: 310,
        y: 168,
        w: 340,
        h: 195,
        accent: '#34d399',
        role: '集成多颗 QFN/BGA 逻辑与调压芯片，配合高密度铜金微总线提供低延迟并行通路。',
        signalPath: 'ALU / 寄存器 ⇄ 片内总线矩阵 ⇄ Cache / BIU',
        examPoint: '片内总线宽度通常与机器字长（32/64 位）或缓存行宽对齐。',
      },
      {
        id: 'ic-clk',
        label: '锁相环与 H-Tree 时钟网络',
        shortLabel: 'PLL / 时钟分配区',
        x: 205,
        y: 96,
        w: 550,
        h: 72,
        accent: '#38bdf8',
        role: '将主板 100MHz 基准时钟倍频至数 GHz，并通过对称 H 型走线等延迟送达全片触发器。',
        signalPath: '外部晶振 100MHz → PLL 倍频 → H-Tree 时钟网络 → 各单元',
        examPoint: '消除时钟偏斜（Clock Skew）是保证同步时序电路稳定运行的前提。',
      },
      {
        id: 'ic-pdn',
        label: '片内配电网络与滤波电感',
        shortLabel: 'PDN / 电感电容阵列',
        x: 158,
        y: 220,
        w: 148,
        h: 220,
        accent: '#f59e0b',
        role: '密集布置银色电感、铜线圈与 MLCC 电容，按核心负载实时执行动态调频调压（DVFS）。',
        signalPath: '基板供电平面 → 配电网 / 电感滤波 → 各独立电压域',
        examPoint: '独立电压域允许闲置核心深度休眠（C-State）以大幅降低待机功耗。',
      },
      {
        id: 'ic-frame',
        label: '磨砂黑定位外框与 ESD 边沿',
        shortLabel: '倒角金属外框 / 缺口',
        x: 265,
        y: 418,
        w: 445,
        h: 118,
        accent: '#a78bfa',
        role: '加厚磨砂黑阳极氧化金属外框提供结构刚性、侧边防呆定位缺口与电磁屏蔽保护。',
        signalPath: '内部逻辑信号 → 缓冲保护 → 封装基板走线',
        examPoint: '兼顾机械防护、电磁兼容（EMI）屏蔽与插槽精确定位。',
      },
    ],
  },
  Layer_Pins: {
    id: 'Layer_Pins',
    group: 'layer',
    visualMode: 'photo',
    tabLabel: '金属引脚',
    title: '底部镀金引脚 / 触点阵列（PGA / LGA）',
    subtitle: 'CPU 与主板插槽之间的物理电气接触界面，高密度 24K 镀金针脚矩阵',
    diagramTitle: '3D 实拍展开图 · 点击不同分区查看讲解',
    imageUrl: LAYER_IMAGES.pins,
    imageAlt: 'CPU 底部 24K 镀金引脚阵列 3D 实拍特写图',
    specs: [
      { label: '表面镀层', value: '24K 镀金防氧化低阻接触层' },
      { label: '触点规模', value: '1200~1800+ 根信号与供电触点' },
      { label: '封装演进', value: 'DIP → PGA 针脚 → LGA 触点阵列' },
    ],
    blocks: [
      {
        id: 'pin-pwr',
        label: '中心核心供电与接地阵列（VCC / VSS）',
        shortLabel: '中心供电/接地针脚 (~60%)',
        x: 315,
        y: 255,
        w: 330,
        h: 225,
        accent: '#eab308',
        role: '占据触点总数一半以上，采用电源与地线交替排布以降低回路电感并承载百安级电流。',
        signalPath: '主板 VRM 电感 → 插槽中心触点 → CPU 核心配电网',
        examPoint: '大量触点并非全用于传数据，绝大多数用于稳定大电流供电与高速信号屏蔽。',
      },
      {
        id: 'pin-base',
        label: '深翠绿 PGA 载板与过孔面',
        shortLabel: 'PGA 载板边缘',
        x: 185,
        y: 120,
        w: 590,
        h: 125,
        accent: '#34d399',
        role: '承载密集金针根部的金属焊环与多层过孔，实现从内部电路到外部插槽的电气过渡。',
        signalPath: '内部电路信号 → 载板过孔 → 镀金引脚底座焊环',
        examPoint: '现代桌面处理器由 PGA（针在 CPU）普遍演进为 LGA（针在主板插槽）。',
      },
      {
        id: 'pin-pcie',
        label: '左侧 PCIe 高速差分通道引脚',
        shortLabel: 'PCIe / I/O 差分引脚',
        x: 135,
        y: 265,
        w: 165,
        h: 220,
        accent: '#38bdf8',
        role: '提供直连独立显卡与高速固态硬盘的串行差分收发对（TX/RX）。',
        signalPath: 'System Agent → PCIe 引脚区 → 主板 PCIe x16 / M.2 插槽',
        examPoint: '现代高速外设普遍采用串行差分总线（PCIe）取代老式并行总线。',
      },
      {
        id: 'pin-ddr',
        label: '右侧 DDR 内存与控制引脚',
        shortLabel: 'DDR 内存 / 时钟引脚',
        x: 660,
        y: 265,
        w: 165,
        h: 220,
        accent: '#a78bfa',
        role: '直连主板 DIMM 内存插槽，同时接收主板基准时钟、硬件复位与中断请求信号。',
        signalPath: 'CPU IMC / CU ⇄ 内存与控制引脚 ⇄ 主板插槽',
        examPoint: '双通道内存宽度翻倍（128 bit），理论峰值带宽同步翻倍。',
      },
    ],
  },
  overview: {
    id: 'overview',
    group: 'module',
    visualMode: 'photo',
    tabLabel: 'CPU 总览',
    title: 'CPU 五层三维拆解总览',
    subtitle: '点击图中任意一层物理结构，实时聚光灯高亮并查看工作原理',
    diagramTitle: '3D 实拍五层拆解总图 · 点击任意层级切换',
    imageUrl: LAYER_IMAGES.overview,
    imageAlt: 'CPU 五层三维拆解实拍总览图',
    specs: [
      { label: '核心组成', value: '控制器 (CU) + 运算器 (ALU) + 寄存器 + Cache' },
      { label: '执行周期', value: '取指 → 译码 → 执行 → 访存 → 写回' },
      { label: '性能公式', value: 'CPU时间 = 指令数 × CPI / 主频' },
    ],
    blocks: [
      {
        id: 'ov-ihs',
        label: '第 1 层 · 散热盖（IHS）',
        shortLabel: '散热盖 (IHS)',
        x: 245,
        y: 42,
        w: 470,
        h: 108,
        accent: '#cbd5e1',
        role: '镀镍紫铜顶盖覆盖于 CPU 最上方，均热扩散核心热量并提供机械抗压保护。',
        signalPath: 'CPU 核心热点 → 钎焊/硅脂 → IHS → 外部散热器',
        examPoint: '热设计功耗（TDP）决定散热器选型与持续睿频能力。',
      },
      {
        id: 'ov-sub',
        label: '第 2 层 · 封装基板（Substrate）',
        shortLabel: '封装基板',
        x: 235,
        y: 158,
        w: 490,
        h: 98,
        accent: '#34d399',
        role: '多层玻纤/ABF 基板，负责把硅片微凸点扇出到更大间距的电路触点并集成去耦电容。',
        signalPath: 'Die 微凸点 → 基板多层走线 → 供电与 I/O 引脚',
        examPoint: '完成“微米级硅片”到“毫米级主板”的信号与供电桥接。',
      },
      {
        id: 'ov-die',
        label: '第 3 层 · 硅片（Die）',
        shortLabel: '硅片 (Die)',
        x: 225,
        y: 262,
        w: 510,
        h: 102,
        accent: '#38bdf8',
        role: 'CPU 真正的计算大脑，光刻着控制器、运算器（ALU）、寄存器组与多级高速缓存。',
        signalPath: 'L1I 取指 → 译码 → ALU 执行 → 寄存器/缓存写回',
        examPoint: '遵循取指-译码-执行-访存-写回五阶段指令周期。',
      },
      {
        id: 'ov-ic',
        label: '第 4 层 · 内部电路（Interconnect）',
        shortLabel: '内部电路',
        x: 215,
        y: 372,
        w: 530,
        h: 112,
        accent: '#a78bfa',
        role: '磨砂黑金属框架内封装时钟分配树、调压配电网络与高速信号桥接芯片。',
        signalPath: '片内总线 ⇄ 缓冲/调压芯片 ⇄ 基板供电与信号层',
        examPoint: '保障高速同步时序与瞬态百安级电流稳定供给。',
      },
      {
        id: 'ov-pins',
        label: '第 5 层 · 金属引脚（Pins）',
        shortLabel: '金属引脚',
        x: 235,
        y: 492,
        w: 490,
        h: 104,
        accent: '#eab308',
        role: '底部高密度 24K 镀金引脚阵列，直接插入主板 CPU 插槽传输数据、地址、控制与电源。',
        signalPath: 'CPU 总线接口 ⇄ 镀金引脚 ⇄ 主板系统总线',
        examPoint: '约 60% 以上引脚用于核心供电与接地屏蔽。',
      },
    ],
  },
  controller: {
    id: 'controller',
    group: 'module',
    visualMode: 'photo',
    tabLabel: '控制器',
    title: '控制器（CU）内部结构与微操作时序',
    subtitle: '清晰区分 PC、IR、译码矩阵与时序中断电路',
    diagramTitle: '3D 硅片实拍图 · 点击高亮任意功能单元',
    imageUrl: LAYER_IMAGES.controller,
    imageAlt: 'CPU 控制器（CU）微架构分区图',
    specs: [
      { label: '关键寄存器', value: 'PC (程序计数器) / IR (指令寄存器)' },
      { label: '实现方式', value: '硬布线组合逻辑 / 微程序控制' },
      { label: '输入条件', value: '操作码 OP + 状态标志 + 时序节拍' },
    ],
    blocks: [
      {
        id: 'cu-pc',
        label: '程序计数器（PC）',
        shortLabel: 'PC 程序计数器',
        subText: '自动 +1 · 分支跳转目标地址锁存',
        x: 65,
        y: 52,
        w: 410,
        h: 213,
        accent: '#38bdf8',
        pattern: 'stripes',
        role: '存放下一条待执行指令的主存地址，顺序执行时自动递增，遇到分支/调用时写入目标地址。',
        signalPath: 'PC → MAR → 地址总线 → 主存/L1I 取指',
        examPoint: 'PC 的位数取决于主存地址空间大小，对汇编程序员通常透明或只读。',
      },
      {
        id: 'cu-ir',
        label: '指令寄存器（IR）',
        shortLabel: 'IR 指令寄存器',
        subText: 'OP 操作码  |  Rs 源  |  Rd 目的  |  Imm 立即数',
        x: 485,
        y: 52,
        w: 408,
        h: 213,
        accent: '#a78bfa',
        pattern: 'cells',
        role: '保存当前正在执行的完整机器指令，将操作码送入译码器，地址码送入地址形成电路。',
        signalPath: 'L1I / MDR → IR → 操作码 OP 送 ID',
        examPoint: 'IR 在整条指令执行期间保持内容不变，确保控制信号稳定。',
      },
      {
        id: 'cu-id',
        label: '指令译码器（ID）与微操作发生器',
        shortLabel: 'ID 指令译码器 + 控制信号矩阵',
        subText: '硬布线组合逻辑 / 微程序 ROM · 输出读写使能与 ALUop',
        x: 65,
        y: 276,
        w: 828,
        h: 177,
        accent: '#34d399',
        pattern: 'grid',
        role: '综合操作码、时钟节拍与 ALU 标志位，输出精确的读写使能、多路选择与运算控制信号。',
        signalPath: 'IR(OP) + 节拍脉冲 + PSW 标志 → CU 逻辑 → 控制总线',
        examPoint: '硬布线速度快、适合 RISC；微程序规整易扩展、常用于复杂指令集。',
      },
      {
        id: 'cu-clk',
        label: '时序节拍发生器与中断逻辑',
        shortLabel: 'CLK 时序节拍发生器 & 中断响应电路',
        subText: 'T1 / T2 / T3 / T4 节拍脉冲 · 响应 INTR 保护断点现场',
        x: 180,
        y: 464,
        w: 598,
        h: 129,
        accent: '#f59e0b',
        pattern: 'waves',
        role: '将指令周期划分为机器周期与节拍，并在每条指令末尾查询中断请求以保护现场。',
        signalPath: '主时钟 CLK / 外部 INTR → 时序与中断控制 → CU 切换微序列',
        examPoint: 'CPU 响应可屏蔽中断的条件：开中断、当前指令执行完毕、有中断请求。',
      },
    ],
    traces: [
      { d: 'M 460 163 L 500 163', color: '#38bdf8', label: '取指', lx: 480, ly: 148 },
      { d: 'M 694 248 L 694 292', color: '#a78bfa', label: 'OP 操作码', lx: 745, ly: 274 },
      { d: 'M 480 468 L 480 430', color: '#f59e0b', label: '节拍脉冲', lx: 525, ly: 452 },
    ],
  },
  alu: {
    id: 'alu',
    group: 'module',
    visualMode: 'photo',
    tabLabel: '运算器 (ALU)',
    title: '算术逻辑单元（ALU）内部数据通路',
    subtitle: '分层呈现操作数锁存、超前进位加法器、桶形移位器与状态标志位',
    diagramTitle: '3D 硅片实拍图 · 点击高亮任意功能单元',
    imageUrl: LAYER_IMAGES.alu,
    imageAlt: 'CPU 运算器（ALU）数据通路分区图',
    specs: [
      { label: '核心电路', value: '超前进位加法器 (CLA) + 桶形移位器' },
      { label: '状态输出', value: 'ZF (零) / CF (进位) / OF (溢出) / SF (符号)' },
      { label: '典型延迟', value: '1 个时钟周期完成定点加减逻辑' },
    ],
    blocks: [
      {
        id: 'alu-in',
        label: '双输入操作数暂存器（A / B）',
        shortLabel: '双输入操作数暂存器（A / B）',
        subText: '来自寄存器读口 Rs1 / Rs2 · 补码减法自动取反加 1',
        x: 41,
        y: 27,
        w: 878,
        h: 142,
        accent: '#38bdf8',
        pattern: 'stripes',
        role: '同时锁存两个源操作数送入组合运算电路，支持减法时对 B 端按位取反加 1（补码）。',
        signalPath: '寄存器读口 Rs1 / Rs2 → 暂存器 A / B → ALU 核心',
        examPoint: '计算机中定点加减法统一采用补码运算，将减法转化为加法执行。',
      },
      {
        id: 'alu-cla',
        label: '超前进位加法器（CLA）',
        shortLabel: '超前进位加法器 (CLA)',
        subText: '并行进位生成 G / 传播 P · 低延迟求和',
        x: 41,
        y: 214,
        w: 416,
        h: 215,
        accent: '#84cc16',
        pattern: 'grid',
        role: '并行计算各位进位生成（G）与传播（P），消除逐位串行进位延迟。',
        signalPath: 'A, B, Cin → 进位生成网络 → 高速并行求和输出',
        examPoint: '行波进位加法器延迟 O(n)，分组超前进位显著压缩关键路径延迟。',
      },
      {
        id: 'alu-logic',
        label: '逻辑单元与桶形移位器',
        shortLabel: '逻辑门 & 桶形移位器',
        subText: 'AND / OR / XOR / NOT · 单周期任意位移动',
        x: 503,
        y: 214,
        w: 416,
        h: 215,
        accent: '#a78bfa',
        pattern: 'cells',
        role: '单周期完成按位逻辑运算及任意位数的算术/逻辑/循环移位。',
        signalPath: 'A, B + 移位量 → 逻辑门/多级多路选择器 → 结果总线',
        examPoint: '算术右移保留符号位（等效有符号除 2），逻辑右移高位补 0。',
      },
      {
        id: 'alu-psw',
        label: '多路结果输出与标志位（PSW）',
        shortLabel: '结果 MUX 输出 + 状态标志位',
        subText: 'ZF（零）  |  CF（进位）  |  OF（溢出）  |  SF（符号）',
        x: 41,
        y: 472,
        w: 878,
        h: 141,
        accent: '#f59e0b',
        pattern: 'pins',
        role: '根据 ALUop 控制码选择最终结果写回寄存器，并实时判定溢出（OF）与进位（CF）。',
        signalPath: '运算结果 → MUX 写回总线；进位/符号位 → PSW 状态寄存器',
        examPoint: '无符号数溢出看 CF，有符号补码溢出看 OF（最高位进位与次高位进位异或）。',
      },
    ],
    traces: [
      { d: 'M 268 180 L 268 222', color: '#38bdf8' },
      { d: 'M 692 180 L 692 222', color: '#38bdf8' },
      { d: 'M 268 418 L 268 460', color: '#84cc16' },
      { d: 'M 692 418 L 692 460', color: '#a78bfa' },
    ],
  },
  registers: {
    id: 'registers',
    group: 'module',
    visualMode: 'photo',
    tabLabel: '寄存器组',
    title: 'CPU 片内高速寄存器组（Register File）',
    subtitle: '清晰区分通用寄存器阵列、专用控制寄存器与 PSW 程序状态字',
    diagramTitle: '3D 硅片实拍图 · 点击高亮任意寄存器组',
    imageUrl: LAYER_IMAGES.registers,
    imageAlt: 'CPU 高速寄存器组分区图',
    specs: [
      { label: '物理实现', value: '多端口高速 D 触发器阵列' },
      { label: '读写能力', value: '2 读 1 写（或多发超标量更多端口）' },
      { label: '典型分类', value: '通用寄存器 / 专用控制寄存器 / 标志寄存器' },
    ],
    blocks: [
      {
        id: 'reg-gpr',
        label: '通用寄存器组（GPR）',
        shortLabel: '通用寄存器组（GPR）',
        subText: 'R0~R31 / RAX~R15 · 2 读 1 写多端口触发器阵列',
        x: 78,
        y: 42,
        w: 492,
        h: 382,
        accent: '#f59e0b',
        pattern: 'stripes',
        role: '存放算术操作数、数组基址与变址偏移量，是汇编指令最直接的操作对象。',
        signalPath: '译码器选通读口 → 两个源操作数同时送 ALU → 结果回写目标寄存器',
        examPoint: 'RISC 架构采用 Load/Store 风格，所有运算指令的操作数均来自通用寄存器。',
      },
      {
        id: 'reg-spec',
        label: '专用控制寄存器（PC / SP / IR）',
        shortLabel: '专用控制寄存器',
        subText: 'PC · SP 栈指针 · IR · MAR / MDR（透明）',
        x: 606,
        y: 42,
        w: 276,
        h: 428,
        accent: '#38bdf8',
        pattern: 'grid',
        role: '分别记录指令地址、函数调用栈顶位置与访存缓冲，其中 MAR/MDR 对程序员透明。',
        signalPath: '函数调用/中断 → SP 压栈保存 PC 与现场 → 返回时弹栈恢复',
        examPoint: '用户可见寄存器：通用寄存器、PSW、PC、SP；透明寄存器：IR、MAR、MDR。',
      },
      {
        id: 'reg-psw',
        label: '程序状态字寄存器（PSW / FLAGS）',
        shortLabel: 'PSW 程序状态字寄存器',
        subText: '条件码标志位 · 中断允许位 IF · 内核/用户特权级',
        x: 78,
        y: 474,
        w: 804,
        h: 126,
        accent: '#a78bfa',
        pattern: 'pins',
        role: '记录 ALU 运算标志、CPU 当前处于内核态还是用户态以及是否允许响应外部中断。',
        signalPath: 'ALU 标志更新 → PSW → 条件转移指令判定 / 操作系统特权保护',
        examPoint: '中断隐指令自动将 PC 与 PSW 压栈保存，保证断点和状态不丢失。',
      },
    ],
    traces: [
      { d: 'M 518 238 L 548 238', color: '#38bdf8', dashed: true },
      { d: 'M 295 398 L 295 438', color: '#f59e0b' },
      { d: 'M 718 398 L 718 438', color: '#a78bfa' },
    ],
  },
  cache: {
    id: 'cache',
    group: 'module',
    visualMode: 'photo',
    tabLabel: '缓存 (Cache)',
    title: '多级高速缓存（L1 / L2 / L3 Cache）',
    subtitle: '清晰区分 L1、L2、L3 多级缓存与 Tag/MESI 一致性阵列',
    diagramTitle: '3D 硅片实拍图 · 点击不同层级查看延迟与映射',
    imageUrl: LAYER_IMAGES.cache,
    imageAlt: 'CPU 多级高速缓存结构分区图',
    specs: [
      { label: 'L1 / L2 / L3', value: 'L1 (~1ns) → L2 (~4ns) → L3 (~12ns)' },
      { label: '经典结构', value: '哈佛分离 L1 (L1I + L1D) + 统一 L2/L3' },
      { label: '写策略', value: '写回法 (Write-Back) + 脏位 (Dirty Bit)' },
    ],
    blocks: [
      {
        id: 'ca-l1',
        label: 'L1 指令缓存 / 数据缓存（核内私有）',
        shortLabel: 'L1I 指令 + L1D 数据缓存（~1ns · 32~64KB/核）',
        subText: '哈佛分离式设计 · 同一周期并行取指与读写数据',
        x: 62,
        y: 48,
        w: 836,
        h: 140,
        accent: '#38bdf8',
        pattern: 'stripes',
        role: '指令与数据物理分离，允许流水线在同一时钟周期并行取指与读写数据，避免结构冒险。',
        signalPath: '核心取指 → L1I；核心 Load/Store → L1D（延迟约 3~4 周期）',
        examPoint: 'L1 采用分离式设计（哈佛结构），容量通常 32KB~64KB/核。',
      },
      {
        id: 'ca-l2',
        label: 'L2 私有统一缓存',
        shortLabel: 'L2 核内私有统一缓存（~4ns · 512KB~2MB/核）',
        subText: '指令与数据统一存放 · 承接 L1 缺失回填请求',
        x: 62,
        y: 204,
        w: 836,
        h: 176,
        accent: '#a78bfa',
        pattern: 'grid',
        role: '承接 L1 缺失请求，容量通常 512KB~2MB/核，兼顾较高命中率与较低访问延迟。',
        signalPath: 'L1 缺失 → 查 L2 Tag 阵列 → 命中回填 L1 / 缺失查 L3',
        examPoint: '组相联映射将地址拆分为：标记 (Tag) + 组号 (Index) + 块内偏移 (Offset)。',
      },
      {
        id: 'ca-l3',
        label: 'L3 多核共享末级缓存（LLC）',
        shortLabel: 'L3 多核共享缓存（~12ns · 16~64MB+）',
        subText: '全片高密度 SRAM 共享池 · Ring Bus 核间高速交换',
        x: 62,
        y: 394,
        w: 554,
        h: 200,
        accent: '#34d399',
        pattern: 'cells',
        role: '全片多核共享的大容量 SRAM，充当核间数据交换缓冲区并大幅减少主存访问。',
        signalPath: '各核 L2 ⇄ 环形总线 ⇄ L3 Cache ⇄ 主存控制器',
        examPoint: '替换算法常用 LRU（最近最少使用）或其近似算法。',
      },
      {
        id: 'ca-tag',
        label: 'Tag 比较器与 MESI 一致性',
        shortLabel: 'Tag / MESI 状态',
        subText: '有效位 · 脏位 · 一致性校验',
        x: 624,
        y: 394,
        w: 274,
        h: 200,
        accent: '#f59e0b',
        pattern: 'pins',
        role: '校验有效位并比对 Tag 判断是否命中，通过 MESI 协议保证多核副本数据一致。',
        signalPath: '地址 Tag 比较 + 有效位 = 1 → Cache 命中',
        examPoint: '写回法仅在脏块被替换出 Cache 时才写回主存，显著降低总线写流量。',
      },
    ],
    traces: [
      { d: 'M 480 186 L 480 224', color: '#38bdf8', label: 'L1 缺失', lx: 525, ly: 209 },
      { d: 'M 336 348 L 336 388', color: '#a78bfa', label: 'L2 缺失', lx: 381, ly: 372 },
      { d: 'M 604 480 L 634 480', color: '#f59e0b', dashed: true },
    ],
  },
  bus: {
    id: 'bus',
    group: 'module',
    visualMode: 'photo',
    tabLabel: '总线接口',
    title: '总线接口单元（BIU）与三总线系统互联',
    subtitle: '清晰展示数据总线（双向）、地址总线（单向）与控制总线',
    diagramTitle: '3D 硅片实拍图 · 点击高亮任意总线通道',
    imageUrl: LAYER_IMAGES.bus,
    imageAlt: 'CPU 总线接口单元与三总线结构图',
    specs: [
      { label: '三大总线', value: '数据总线 (双向) / 地址总线 (单向) / 控制总线' },
      { label: '物理载体', value: '内部电路 → 封装基板走线 → 镀金引脚' },
      { label: '高速互联', value: '多通道 DDR 内存总线 + PCIe 串行通道' },
    ],
    blocks: [
      {
        id: 'bus-data',
        label: '数据总线（Data Bus）',
        shortLabel: '双向数据总线（Data Bus）⇄',
        subText: '在 CPU 与主存、I/O 之间双向并行传输指令与操作数',
        x: 24,
        y: 36,
        w: 912,
        h: 176,
        accent: '#34d399',
        pattern: 'stripes',
        role: '在 CPU 与主存、I/O 接口之间双向传输数据与指令，其宽度决定单次传输的数据位数。',
        signalPath: 'CPU MDR / L3 ⇄ BIU 驱动器 ⇄ 双向数据总线 ⇄ 主存 / 外设',
        examPoint: '总线带宽 = 总线宽度(Byte) × 工作频率 × 每周期传输次数。',
      },
      {
        id: 'bus-addr',
        label: '地址总线（Address Bus）',
        shortLabel: '单向地址总线（Address Bus）→',
        subText: '由 CPU 单向发出主存单元/端口地址 · n 位寻址 2ⁿ 空间',
        x: 24,
        y: 236,
        w: 912,
        h: 169,
        accent: '#38bdf8',
        pattern: 'grid',
        role: '由 CPU 单向发出待访问的主存单元或 I/O 端口地址，宽度决定最大直接寻址空间。',
        signalPath: 'CPU MAR → 地址驱动器 → 单向地址总线 → 主存译码器',
        examPoint: 'n 位地址总线最大可寻址 2ⁿ 个存储单元（如 32 位对应 4GB 字节空间）。',
      },
      {
        id: 'bus-ctrl',
        label: '控制总线（Control Bus）',
        shortLabel: '控制总线（Control Bus）',
        subText: 'RD / WR 读写选通 · CLK 时钟 · INTR 中断 · DMA 请求',
        x: 24,
        y: 430,
        w: 912,
        h: 176,
        accent: '#f59e0b',
        pattern: 'waves',
        role: '单根信号线多为单向，整体呈双向：发出读写/时钟信号，并接收中断与 DMA 总线请求。',
        signalPath: 'CU 控制信号 → 读/写选通；外设 → INTR 中断 / HOLD 总线请求',
        examPoint: 'DMA 方式下外设通过控制总线申请接管总线，实现与主存的高速成批直传。',
      },
    ],
    traces: [
      { d: 'M 480 214 L 480 254', color: '#34d399', dashed: true },
      { d: 'M 480 386 L 480 426', color: '#38bdf8', dashed: true },
    ],
  },
};

const TAB_ORDER: DetailTabId[] = [
  'Layer_IHS',
  'Layer_Substrate',
  'Layer_Die',
  'Layer_InternalCircuit',
  'Layer_Pins',
  'overview',
  'controller',
  'alu',
  'registers',
  'cache',
  'bus',
];

const props = defineProps<{
  open: boolean;
  activeTab: DetailTabId;
}>();

const emit = defineEmits<{
  close: [];
  'update:activeTab': [tab: DetailTabId];
}>();

const currentSpec = computed(() => DETAIL_SPECS[props.activeTab] ?? DETAIL_SPECS.overview);
const selectedBlockId = shallowRef<string>(currentSpec.value.blocks[0]?.id ?? '');
const hoveredBlockId = shallowRef<string | null>(null);
const imageError = shallowRef(false);
const activeImageUrl = shallowRef<string>(currentSpec.value.imageUrl);

watch(
  () => props.activeTab,
  () => {
    selectedBlockId.value = currentSpec.value.blocks[0]?.id ?? '';
    hoveredBlockId.value = null;
    imageError.value = false;
    activeImageUrl.value = currentSpec.value.imageUrl;
  },
  { immediate: true },
);

function handleImageError(): void {
  if (activeImageUrl.value !== FALLBACK_DIE_IMAGE) {
    activeImageUrl.value = FALLBACK_DIE_IMAGE;
    return;
  }
  imageError.value = true;
}

const currentBlock = computed(
  () =>
    currentSpec.value.blocks.find((b) => b.id === selectedBlockId.value) ??
    currentSpec.value.blocks[0],
);

const maskId = computed(() => `spotlight-mask-${props.activeTab}`);

function labelPillWidth(text: string): number {
  let w = 26;
  for (const ch of text) {
    w += ch.charCodeAt(0) > 127 ? 14 : 8.5;
  }
  return Math.max(96, w);
}

function getLabelPos(blk: SubBlock): { x: number; y: number; w: number } {
  const w = labelPillWidth(blk.shortLabel);
  const cx = blk.x + blk.w / 2;
  const x = Math.min(Math.max(12, cx - w / 2), 960 - w - 12);
  const y = blk.y >= 46 ? blk.y - 34 : Math.min(604, blk.y + blk.h + 10);
  return { x, y, w };
}

function cornerBracketPath(blk: SubBlock, len = 20): string {
  const { x, y, w, h } = blk;
  const r = x + w;
  const b = y + h;
  return [
    `M ${x} ${y + len} L ${x} ${y} L ${x + len} ${y}`,
    `M ${r - len} ${y} L ${r} ${y} L ${r} ${y + len}`,
    `M ${x} ${b - len} L ${x} ${b} L ${x + len} ${b}`,
    `M ${r - len} ${b} L ${r} ${b} L ${r} ${b - len}`,
  ].join(' ');
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
</script>

<template>
  <div
    v-if="open"
    class="detail-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="cpu-detail-modal-title"
    @click="emit('close')"
  >
    <div class="detail-modal" @click.stop>
      <div class="detail-top-glow" aria-hidden="true" />

      <!-- Header -->
      <div class="detail-header">
        <div>
          <div class="detail-badge-row">
            <span class="detail-type-pill">
              {{ currentSpec.visualMode === 'photo' ? '3D 实拍拆解' : '清晰分区架构图' }}
            </span>
            <span class="detail-hint-text">点击图中任意彩色分区或闪动白点切换讲解</span>
          </div>
          <h2 id="cpu-detail-modal-title" class="detail-title">
            {{ currentSpec.title }}
          </h2>
          <p class="detail-subtitle">{{ currentSpec.subtitle }}</p>
        </div>

        <button
          type="button"
          class="detail-close-btn"
          aria-label="关闭拆解详图弹窗"
          @click="emit('close')"
        >
          <CpuLabIcon name="x" :size="18" />
        </button>
      </div>

      <!-- Quick Tab Bar -->
      <div class="detail-tabs" role="tablist" aria-label="切换物理层与逻辑模块">
        <button
          v-for="tabId in TAB_ORDER"
          :key="tabId"
          type="button"
          role="tab"
          class="detail-tab-btn"
          :class="{
            'is-active': activeTab === tabId,
            'is-layer': DETAIL_SPECS[tabId].group === 'layer',
          }"
          :aria-selected="activeTab === tabId"
          @click="emit('update:activeTab', tabId)"
        >
          {{ DETAIL_SPECS[tabId].tabLabel }}
        </button>
      </div>

      <!-- Main Body -->
      <div class="detail-body">
        <div class="detail-diagram-card">
          <div class="diagram-card-head">
            <span class="diagram-card-title">{{ currentSpec.diagramTitle }}</span>
            <span class="diagram-card-tip">
              {{ currentSpec.visualMode === 'photo' ? '实拍图 · 聚光灯选区联动' : '高清分区 · 一目了然' }}
            </span>
          </div>

          <div class="render-stage" :class="`mode-${currentSpec.visualMode}`">
            <!-- Photo backdrop (used for physical layers & subtly behind floorplans) -->
            <img
              v-if="!imageError"
              :key="activeImageUrl"
              :src="activeImageUrl"
              :alt="currentSpec.imageAlt"
              class="render-photo"
              :class="{ 'is-dim-bg': currentSpec.visualMode === 'floorplan' }"
              draggable="false"
              @error="handleImageError"
            />
            <div v-else class="render-fallback">
              <span>实拍图加载失败：{{ activeImageUrl }}</span>
            </div>

            <!-- Synchronized 960x640 Interactive SVG -->
            <svg
              viewBox="0 0 960 640"
              class="spotlight-svg"
              role="img"
              :aria-label="currentSpec.diagramTitle"
            >
              <defs>
                <filter id="regionGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <pattern id="fpGrid" width="22" height="22" patternUnits="userSpaceOnUse">
                  <path
                    d="M 22 0 L 0 0 0 22"
                    fill="none"
                    stroke="rgba(255,255,255,0.09)"
                    stroke-width="1"
                  />
                </pattern>
                <pattern id="fpCells" width="16" height="10" patternUnits="userSpaceOnUse">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="13"
                    height="7"
                    rx="1.5"
                    fill="rgba(255,255,255,0.07)"
                    stroke="rgba(255,255,255,0.12)"
                    stroke-width="0.6"
                  />
                </pattern>
                <pattern id="fpStripes" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="14" stroke="rgba(255,255,255,0.09)" stroke-width="5" />
                </pattern>
                <pattern id="fpPins" width="18" height="18" patternUnits="userSpaceOnUse">
                  <circle cx="9" cy="9" r="2.2" fill="rgba(255,255,255,0.18)" />
                </pattern>
                <pattern id="fpWaves" width="48" height="20" patternUnits="userSpaceOnUse">
                  <path
                    d="M 0 14 L 12 14 L 12 5 L 26 5 L 26 14 L 38 14 L 38 5 L 48 5"
                    fill="none"
                    stroke="rgba(255,255,255,0.18)"
                    stroke-width="1.3"
                  />
                </pattern>

                <mask :id="maskId">
                  <rect x="0" y="0" width="960" height="640" fill="white" />
                  <rect
                    v-if="currentBlock"
                    :x="currentBlock.x"
                    :y="currentBlock.y"
                    :width="currentBlock.w"
                    :height="currentBlock.h"
                    rx="12"
                    fill="black"
                  />
                </mask>
              </defs>

              <!-- Subtle blueprint grid frame in floorplan mode -->
              <rect
                v-if="currentSpec.visualMode === 'floorplan'"
                x="18"
                y="18"
                width="924"
                height="604"
                rx="16"
                fill="rgba(5, 13, 28, 0.72)"
                stroke="rgba(96, 175, 255, 0.25)"
                stroke-width="1.5"
              />

              <!-- Dimmed spotlight backdrop for photo mode -->
              <rect
                v-if="currentSpec.visualMode === 'photo'"
                x="0"
                y="0"
                width="960"
                height="640"
                fill="rgba(4, 10, 22, 0.52)"
                :mask="`url(#${maskId})`"
                class="spotlight-dim"
              />

              <!-- Interconnect traces in floorplan mode -->
              <g v-if="currentSpec.visualMode === 'floorplan' && currentSpec.traces">
                <g v-for="(tr, idx) in currentSpec.traces" :key="idx">
                  <path
                    :d="tr.d"
                    fill="none"
                    :stroke="tr.color"
                    stroke-width="3"
                    stroke-opacity="0.72"
                    :stroke-dasharray="tr.dashed ? '6 5' : undefined"
                    stroke-linecap="round"
                  />
                  <g v-if="tr.label && tr.lx && tr.ly">
                    <rect
                      :x="tr.lx - 38"
                      :y="tr.ly - 11"
                      width="76"
                      height="20"
                      rx="10"
                      fill="#071329"
                      :stroke="tr.color"
                      stroke-width="1"
                    />
                    <text
                      :x="tr.lx"
                      :y="tr.ly + 3"
                      text-anchor="middle"
                      fill="#e8f4ff"
                      font-size="11"
                      font-weight="600"
                    >
                      {{ tr.label }}
                    </text>
                  </g>
                </g>
              </g>

              <!-- Interactive regions -->
              <g
                v-for="blk in currentSpec.blocks"
                :key="blk.id"
                class="region-group"
                :class="{
                  'is-selected': selectedBlockId === blk.id,
                  'is-hovered': hoveredBlockId === blk.id,
                }"
                role="button"
                tabindex="0"
                @click="selectedBlockId = blk.id"
                @mouseenter="hoveredBlockId = blk.id"
                @mouseleave="hoveredBlockId = null"
                @keydown.enter.prevent="selectedBlockId = blk.id"
                @keydown.space.prevent="selectedBlockId = blk.id"
              >
                <!-- Distinct colored hardware card in floorplan mode -->
                <template v-if="currentSpec.visualMode === 'floorplan'">
                  <rect
                    :x="blk.x"
                    :y="blk.y"
                    :width="blk.w"
                    :height="blk.h"
                    rx="14"
                    :fill="hexToRgba(blk.accent, selectedBlockId === blk.id ? 0.28 : 0.13)"
                    :stroke="selectedBlockId === blk.id ? '#ffffff' : blk.accent"
                    :stroke-width="selectedBlockId === blk.id ? 2.6 : 1.7"
                    class="fp-card-rect"
                  />
                  <rect
                    v-if="blk.pattern && blk.pattern !== 'none'"
                    :x="blk.x + 2"
                    :y="blk.y + 2"
                    :width="blk.w - 4"
                    :height="blk.h - 4"
                    rx="12"
                    :fill="`url(#fp${blk.pattern.charAt(0).toUpperCase()}${blk.pattern.slice(1)})`"
                    pointer-events="none"
                    :opacity="selectedBlockId === blk.id ? 0.95 : 0.65"
                  />
                  <!-- Colored corner indicator dot -->
                  <circle
                    :cx="blk.x + 20"
                    :cy="blk.y + 22"
                    r="5"
                    :fill="selectedBlockId === blk.id ? '#ffffff' : blk.accent"
                  />
                  <!-- Clear centered label & subText -->
                  <text
                    :x="blk.x + blk.w / 2"
                    :y="blk.y + blk.h / 2 - (blk.subText ? 4 : -5)"
                    text-anchor="middle"
                    class="fp-title-text"
                    :fill="selectedBlockId === blk.id ? '#ffffff' : '#e6f2ff'"
                  >
                    {{ blk.shortLabel }}
                  </text>
                  <text
                    v-if="blk.subText"
                    :x="blk.x + blk.w / 2"
                    :y="blk.y + blk.h / 2 + 22"
                    text-anchor="middle"
                    class="fp-sub-text"
                  >
                    {{ blk.subText }}
                  </text>
                </template>

                <!-- Transparent hit box in photo mode (with faint colored outline) -->
                <template v-else>
                  <rect
                    :x="blk.x"
                    :y="blk.y"
                    :width="blk.w"
                    :height="blk.h"
                    rx="10"
                    class="region-hit"
                    :class="{
                      'is-selected': selectedBlockId === blk.id,
                      'is-hovered': hoveredBlockId === blk.id,
                    }"
                    :stroke="selectedBlockId === blk.id ? '#ffffff' : blk.accent"
                  />
                </template>

                <!-- Pulsing bright-white hotspot dot for unselected zones -->
                <g
                  v-if="selectedBlockId !== blk.id"
                  :transform="
                    currentSpec.visualMode === 'floorplan'
                      ? `translate(${blk.x + blk.w - 22}, ${blk.y + 22})`
                      : `translate(${blk.x + blk.w / 2}, ${blk.y + blk.h / 2})`
                  "
                  class="hotspot-marker"
                >
                  <circle r="14" class="hotspot-pulse-ring" />
                  <circle r="7.5" class="hotspot-halo" />
                  <circle r="4" class="hotspot-core" />
                </g>

                <!-- Hover mini label in photo mode -->
                <g
                  v-if="currentSpec.visualMode === 'photo' && selectedBlockId !== blk.id && hoveredBlockId === blk.id"
                  class="region-label-pill"
                >
                  <rect
                    :x="getLabelPos(blk).x"
                    :y="getLabelPos(blk).y"
                    :width="getLabelPos(blk).w"
                    height="24"
                    rx="12"
                    fill="rgba(7, 18, 38, 0.9)"
                    stroke="rgba(255, 255, 255, 0.78)"
                    stroke-width="1"
                  />
                  <text
                    :x="getLabelPos(blk).x + getLabelPos(blk).w / 2"
                    :y="getLabelPos(blk).y + 16"
                    text-anchor="middle"
                    class="region-label-text"
                  >
                    {{ blk.shortLabel }}
                  </text>
                </g>
              </g>

              <!-- Active region glowing corner brackets -->
              <g v-if="currentBlock" class="active-overlay" pointer-events="none">
                <path
                  :d="cornerBracketPath(currentBlock, 22)"
                  fill="none"
                  :stroke="currentSpec.visualMode === 'photo' ? '#38d9ff' : '#ffffff'"
                  stroke-width="3.4"
                  stroke-linecap="round"
                  filter="url(#regionGlow)"
                  class="active-brackets"
                />
                <template v-if="currentSpec.visualMode === 'photo'">
                  <rect
                    :x="getLabelPos(currentBlock).x"
                    :y="getLabelPos(currentBlock).y"
                    :width="getLabelPos(currentBlock).w"
                    height="26"
                    rx="13"
                    fill="rgba(6, 18, 42, 0.92)"
                    stroke="#ffffff"
                    stroke-width="1.3"
                    filter="url(#regionGlow)"
                  />
                  <circle
                    :cx="getLabelPos(currentBlock).x + 12"
                    :cy="getLabelPos(currentBlock).y + 13"
                    r="3.2"
                    fill="#ffffff"
                  />
                  <text
                    :x="getLabelPos(currentBlock).x + getLabelPos(currentBlock).w / 2 + 5"
                    :y="getLabelPos(currentBlock).y + 17.5"
                    text-anchor="middle"
                    class="region-label-text is-active"
                  >
                    {{ currentBlock.shortLabel }}
                  </text>
                </template>
              </g>
            </svg>
          </div>

          <!-- Hardware Specs Row -->
          <div class="spec-chips-row">
            <div v-for="sp in currentSpec.specs" :key="sp.label" class="spec-chip">
              <span class="spec-chip-label">{{ sp.label }}</span>
              <span class="spec-chip-value">{{ sp.value }}</span>
            </div>
          </div>
        </div>

        <!-- Right-Side Inspector -->
        <div v-if="currentBlock" class="detail-inspector">
          <div class="inspector-head">
            <span
              class="inspector-dot"
              :style="{ backgroundColor: currentBlock.accent }"
            />
            <h3 class="inspector-title">{{ currentBlock.label }}</h3>
          </div>

          <div class="inspector-section">
            <div class="inspector-label">核心作用</div>
            <p class="inspector-text">{{ currentBlock.role }}</p>
          </div>

          <div class="inspector-section">
            <div class="inspector-label">信号 / 数据通路</div>
            <p class="inspector-path">{{ currentBlock.signalPath }}</p>
          </div>

          <div class="inspector-section inspector-exam">
            <div class="inspector-label">计组核心要点</div>
            <p class="inspector-text">{{ currentBlock.examPoint }}</p>
          </div>

          <div class="inspector-quick-list">
            <button
              v-for="blk in currentSpec.blocks"
              :key="`btn-${blk.id}`"
              type="button"
              class="quick-block-btn"
              :class="{ 'is-selected': selectedBlockId === blk.id }"
              @click="selectedBlockId = blk.id"
            >
              {{ blk.label }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  pointer-events: auto;
  background: rgba(2, 7, 18, 0.8);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.detail-modal {
  position: relative;
  width: min(1040px, 95vw);
  max-height: 92dvh;
  overflow-y: auto;
  border-radius: 16px;
  padding: 22px 24px 24px;
  background: rgba(8, 18, 38, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 0 40px rgba(32, 130, 255, 0.26),
    0 20px 56px rgba(0, 4, 14, 0.78);
  color: #f2f7ff;
}

.detail-top-glow {
  position: absolute;
  top: 0;
  left: 18%;
  right: 18%;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.85) 50%, transparent);
}

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(110, 180, 255, 0.2);
}

.detail-badge-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.detail-type-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.42);
  color: #ffffff;
  letter-spacing: 0.5px;
}

.detail-hint-text {
  font-size: 12px;
  color: #8cbce8;
}

.detail-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f8fbff;
}

.detail-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: #9ec4e8;
}

.detail-close-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.26);
  background: rgba(18, 40, 82, 0.55);
  color: #e6f2ff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.18s ease;
}

.detail-close-btn:hover {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.72);
  color: #ffffff;
}

.detail-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 14px 0 16px;
}

.detail-tab-btn {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(90, 168, 255, 0.28);
  background: rgba(12, 28, 58, 0.6);
  color: #bed9f5;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;
}

.detail-tab-btn:hover {
  border-color: rgba(255, 255, 255, 0.55);
  color: #ffffff;
}

.detail-tab-btn.is-active {
  background: rgba(255, 255, 255, 0.94);
  border-color: #ffffff;
  color: #08152c;
  font-weight: 700;
  box-shadow: 0 0 14px rgba(255, 255, 255, 0.45);
}

.detail-body {
  display: grid;
  grid-template-columns: minmax(0, 1.42fr) minmax(265px, 1fr);
  gap: 16px;
  align-items: start;
}

.detail-diagram-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 12px;
  background: rgba(6, 16, 36, 0.76);
  border: 1px solid rgba(90, 168, 255, 0.24);
}

.diagram-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.diagram-card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e8f4ff;
}

.diagram-card-tip {
  font-size: 11.5px;
  color: #82b4e2;
}

.render-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  border-radius: 10px;
  overflow: hidden;
  background: #070d18;
  border: 1px solid rgba(110, 180, 255, 0.28);
  box-shadow: inset 0 0 28px rgba(0, 0, 0, 0.55);
}

.render-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  user-select: none;
  transition: opacity 0.25s ease, filter 0.25s ease;
}

.render-photo.is-dim-bg {
  opacity: 0.24;
  filter: blur(2.5px) saturate(1.15);
}

.render-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7ea8d4;
  font-size: 13px;
  background: radial-gradient(circle at center, #0e1e3a 0%, #050b16 100%);
}

.spotlight-svg {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  display: block;
}

.spotlight-dim {
  pointer-events: none;
  transition: opacity 0.22s ease;
}

.region-group {
  cursor: pointer;
  outline: none;
}

.fp-card-rect {
  transition: fill 0.18s ease, stroke 0.18s ease, stroke-width 0.18s ease;
}

.region-group.is-hovered .fp-card-rect {
  stroke-width: 2.2;
}

.fp-title-text {
  font-size: 20px;
  font-weight: 700;
  pointer-events: none;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.65));
}

.fp-sub-text {
  fill: #c6dff8;
  font-size: 13.5px;
  font-weight: 500;
  pointer-events: none;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.7));
}

.region-hit {
  fill: transparent;
  stroke-width: 1.4;
  stroke-opacity: 0.28;
  stroke-dasharray: 6 4;
  transition: stroke-opacity 0.18s ease, stroke-width 0.18s ease, fill 0.18s ease;
}

.region-hit.is-hovered {
  stroke-opacity: 0.9;
  fill: rgba(255, 255, 255, 0.08);
}

.region-hit.is-selected {
  stroke-opacity: 0.95;
  stroke-width: 2.2;
  stroke-dasharray: none;
  fill: transparent;
}

.hotspot-pulse-ring {
  fill: none;
  stroke: rgba(255, 255, 255, 0.9);
  stroke-width: 1.8;
  transform-box: fill-box;
  transform-origin: center;
  animation: modalHotspotPulse 2.1s cubic-bezier(0.22, 0.61, 0.36, 1) infinite;
}

.hotspot-halo {
  fill: rgba(255, 255, 255, 0.32);
}

.hotspot-core {
  fill: #ffffff;
  filter: drop-shadow(0 0 6px #ffffff);
}

@keyframes modalHotspotPulse {
  0% {
    transform: scale(0.55);
    opacity: 0.95;
  }
  70% {
    transform: scale(1.45);
    opacity: 0.18;
  }
  100% {
    transform: scale(1.65);
    opacity: 0;
  }
}

.active-brackets {
  animation: bracketBreath 2.4s ease-in-out infinite;
}

@keyframes bracketBreath {
  0%,
  100% {
    opacity: 0.88;
  }
  50% {
    opacity: 1;
  }
}

.region-label-text {
  fill: #e8f4ff;
  font-size: 12.5px;
  font-weight: 600;
  pointer-events: none;
}

.region-label-text.is-active {
  fill: #ffffff;
  font-weight: 700;
}

.spec-chips-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.spec-chip {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(14, 30, 62, 0.72);
  border: 1px solid rgba(90, 168, 255, 0.2);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.spec-chip-label {
  font-size: 11px;
  color: #86b4e0;
}

.spec-chip-value {
  font-size: 12px;
  font-weight: 600;
  color: #eef6ff;
  line-height: 1.35;
}

.detail-inspector {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: rgba(11, 24, 52, 0.78);
  border: 1px solid rgba(110, 180, 255, 0.26);
}

.inspector-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.inspector-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 10px currentColor;
}

.inspector-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
}

.inspector-section {
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(7, 18, 40, 0.65);
  border: 1px solid rgba(90, 168, 255, 0.18);
}

.inspector-exam {
  border-color: rgba(255, 255, 255, 0.26);
  background: rgba(255, 255, 255, 0.05);
}

.inspector-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #8cc4f4;
  margin-bottom: 5px;
  letter-spacing: 0.4px;
}

.inspector-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: #dcecff;
}

.inspector-path {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #9cecff;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.inspector-quick-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: auto;
  padding-top: 4px;
}

.quick-block-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid rgba(90, 168, 255, 0.26);
  background: rgba(14, 34, 70, 0.6);
  color: #c2ddf7;
  font-family: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.quick-block-btn:hover {
  border-color: rgba(255, 255, 255, 0.55);
  color: #ffffff;
}

.quick-block-btn.is-selected {
  background: rgba(255, 255, 255, 0.18);
  border-color: #ffffff;
  color: #ffffff;
  font-weight: 600;
}

@media (max-width: 880px) {
  .detail-body {
    grid-template-columns: 1fr;
  }
  .spec-chips-row {
    grid-template-columns: 1fr;
  }
}
</style>
