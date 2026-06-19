# 风叶穿行

风叶穿行是bilibili在2022年春季末在首页版头推出的一款像素风格平台跳跃类小游戏

## 仓库描述

本仓库为该游戏的留档，其中代码为源码格式化后的结果，本人没有对其进行逆向，所以你看到的是混淆后的。代码我改了所有的资源引用路径，删了暂停的触发代码

**源代码**：[odXH9yzdsj.js](https://activity.hdslb.com/blackboard/static/20220330/00979505aec5edd6e5c2f8c096fa0f62/odXH9yzdsj.js)

## 本地游玩方法

1. 将本仓库的代码拉到你本地
2. 推荐使用nodejs启动服务器，[下载nodejs](https://nodejs.org/en/download)
3. 完成下载安装后进入终端运行以下命令

```bash
# 查看是否有http-server
npm http-server --version

# 若没有则运行以下命令
npm install http-server -g

# 进入项目文件夹
cd 此处填写文件夹路径

# 启动本地服务器
http-server

# 浏览器打开跳出来的链接就可以了
```

## 操作方法

| 按键 | 效用 |
| --- | --- |
| `A / ArrowLeft` | 向左移动 |
| `D / ArrowRight` | 向右移动 |
| `S / ArrowDown` | 向下穿过所站叶片 |
| `W / J / ArrowUp / Space` | 跳跃 |
| `Z / K` | 抓住叶片茎部 |
| `Z` | 重开游戏 |

### 推荐的按键组合：
1. WASD + J + K （最推荐）
2. 方向键 + Z + 空格 （一般）

## 项目文件结构

```
│   .gitattributes
│   .gitignore
│   favicon.ico
│   index.html
│   odXH9yzdsj.js         #主程序
│   README.md
│
├───bfs                   #图片资源
│       ...
│
└───blackboard            #配置文件？还有两个字体文件
        ...
```

# LICENSE

应b站要求，使用 GPL v3.0