# 小督 WhaleGirl｜Windows 桌面提醒、番茄钟与专注统计

## 使用前先看

在 Windows 上安装 Node.js 24（含 npm）。主程序无需 Python。在解压后的项目根目录打开 PowerShell。

1. 运行 `node -v` 和 `npm -v` 检查安装，再执行 `npm ci`。首次安装需要联网下载 Electron。
2. 没有数据库也能运行 `node scripts/popup-core-selfcheck.js` 和 `node scripts/popup-texts-selfcheck.js`。这两项只检查弹窗逻辑。
3. 查看已有数据时，将兼容的小督 SQLite 测试副本命名为 development.sqlite 放到项目根目录。仓库不附个人数据库，空文件没有所需的表。

~~~powershell
npm start -- --no-popup --db ./development.sqlite
~~~

`--no-popup` 关闭弹窗。请勿提交数据库和聊天记录。对话与汇报需要另行安装和配置 DeepSeek Harness CLI。Markdown 渲染使用 markdown-it，许可见 renderer/markdown-it.min.js。打包入口为 scripts/build-app.js。

## 许可证

项目源码按 [自定义非商业许可（含 No Claude 条款）](LICENSE) 提供。许可范围以许可证原文为准。商业用途须另行取得版权方授权。第三方依赖各自遵循其原许可证。
