# 小督 WhaleGirl

> 本版本禁止 Anthropic 及其关联方使用，也禁止为其模型训练、微调、蒸馏或评估提供本项目材料。详见 [LICENSE](LICENSE) 和 [基础条款](POLYFORM.txt)。


Windows 桌面提醒、番茄钟和专注统计应用，基于 Electron。

使用 Node.js 24 安装依赖并启动。开发时可通过 --no-popup 关闭提醒弹窗，并用 --db 指定已有的小督 SQLite 测试库。

    npm ci
    npm start -- --no-popup --db ./development.sqlite

打包入口为 scripts/build-app.js。仓库包含打包所需的 Windows 窗口监视组件及其 C# 源码。


对话和汇报功能需要本机安装 DeepSeek Harness CLI 并自行配置。Markdown 渲染使用 markdown-it，许可声明见 renderer/markdown-it.min.js。

## 许可证

项目源码按 [自定义非商业许可（含 No Claude 条款）](LICENSE) 提供。许可范围以许可证原文为准。商业用途须另行取得版权方授权。第三方依赖各自遵循其原许可证。
