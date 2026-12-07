# 风叶穿行

风叶穿行是 bilibili 在 2022 年春季末于首页版头推出的一款像素风格平台跳跃类小游戏。

本项目已基于原版留档使用 **TypeScript + Vite + WebGL2 + Matter.js + gl-matrix** 完整重写，并对全部资源进行了分类与语义化重命名，在保持与原版完全一致的游戏机制、物理手感、渲染表现与交互行为的前提下，提供清晰可读的模块化代码结构。

## 本地游玩与开发

需要安装 [Node.js](https://nodejs.org/)（推荐 Node 18+）：

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 类型检查与生产构建（输出到 dist/）
npm run build

# 预览生产构建结果
npm run preview
```

Windows 用户也可以在完成 `npm install` 后直接双击 `风叶穿行.bat` 启动游戏。

## 操作方法

| 按键 | 效用 |
| --- | --- |
| `A / ArrowLeft` | 向左移动 |
| `D / ArrowRight` | 向右移动 |
| `S / ArrowDown` | 向下穿过所站叶片 |
| `W / J / C / ArrowUp / Space` | 跳跃 |
| `Z / K` | 抓住叶片茎部 |
| `Z` | 结算界面重开游戏 |

### 推荐的按键组合
1. `WASD + J + K`（最推荐）
2. `方向键 + Z + 空格`

## 项目结构

```
├── index.html                        # 页面入口
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── favicon.ico
│   └── assets/
│       ├── fonts/                    # 像素字体与分享卡片字体
│       ├── sprites/
│       │   ├── background/           # 视差背景层（天空、云、远山、近景）
│       │   ├── bird/                 # 30秒里程碑小鸟与数字贴图
│       │   ├── characters/           # 22、33 精灵图与动画图集
│       │   ├── countdown/            # 开场 3-2-1-GO 倒计时图集
│       │   ├── leaves/               # 飘落树叶粒子贴图
│       │   ├── shamrocks/            # 普通/陷阱/幸运三叶草图集
│       │   └── wind/                 # 前景风效动画图集
│       └── ui/
│           ├── guide/                # 11步新手教程图文
│           └── icons/                # 结算与教程界面图标
└── src/
    ├── main.ts                       # 独立运行入口与全局类导出
    ├── env.d.ts                      # 全局声明与 GLSL 导入类型
    ├── engine/                       # 自定义 WebGL2 渲染引擎与着色器
    │   ├── camera.ts
    │   ├── clock.ts
    │   ├── keyboard-input.ts
    │   ├── particle-system.ts
    │   ├── renderer.ts
    │   ├── scene-node.ts
    │   ├── shader-program.ts
    │   ├── sprite.ts
    │   ├── animated-sprite.ts
    │   ├── state-machine.ts
    │   └── shaders/                  # GLSL ES 3.00 顶点/片元着色器
    ├── game/
    │   ├── assets.ts                 # 资源清单与统一加载器
    │   ├── config.ts                 # 物理参数、难度阶段与结算文案
    │   ├── session.ts                # 运行时分数、阶段与物理世界状态
    │   ├── game.ts                   # BannerGameSpring2022 主控类
    │   ├── entities/                 # 场景与游戏实体
    │   └── ui/                       # Shadow DOM HUD、教程与分享弹窗
    └── utils/                        # 图片/字体加载、数学与 B 站接口工具
```

## LICENSE

应 B 站要求，使用 GPL v3.0
