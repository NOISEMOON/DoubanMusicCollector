## Introduction
支持通过 Spotify/网易云音乐/Discogs/Bandcamp/Rate Your Music 快速录入音乐条目。

在以下两个项目的基础上，增加了通过 Spotify 添加音乐条目的功能：
- https://github.com/Sneexy/DoubanAddCloudMusicHelper
- https://github.com/zeqianli/DoubanListingHelper

## Usage

1. 在本页面点击 Code -> Download ZIP，下载 zip 文件到本地并解压
2. 在 Chrome 浏览器中加载解压后的插件，或在 Firefox 中通过 `about:debugging` -> `This Firefox` -> `Load Temporary Add-on...` 选择本目录下的 `manifest.json`
3. 在 Spotify 客户端中点击分享，复制 Album Link
4. 访问 Spotify for Developers 并登录：https://developer.spotify.com/documentation/web-api/reference/get-an-album
5. 在 id 中输入 album id，例如：`https://open.spotify.com/album/449cSwxW2mczsRKAV8BetQ?si=cCZ287s4SD6seUCIFXLEEA` 中的 `449cSwxW2mczsRKAV8BetQ`
6. 点击 Send request，等待下方 Response 显示与输入 ID 对应的专辑信息
7. 点击左上角的 Collect
8. 跳转到豆瓣音乐，检查信息填写有无错误，进入下一步，手动上传图片

更新插件后，请在 Chrome 的扩展程序管理页面重新加载插件，并刷新 Spotify 页面。

![image](https://github.com/NOISEMOON/DoubanMusicCollector/assets/5170675/366ab630-24b5-4995-8fe8-23a44425fafe)

## Contact
有任何使用问题请私信我，我会及时更新此插件：
- douban: https://www.douban.com/people/69377706/

## Updates
### 2026-12-11
- 适配了新版 Spotify Web API 页面，解决了报错
### 2026-04-30
- 增加了 Manifest V3 在 Firefox 下的后台兼容配置
- 增加了 Rate Your Music release 页面解析支持
### 2025-07-18
- 修复了 discogs 解析报错，无法跳转的问题
### 2024-07-12
- 将 HTML 实体表示的特殊字符反转义为原始字符
### 2024-07-11 
- Manifest 升级到了 V3，避免 V2 版本的过期问题：https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline?hl=zh-cn
- 增加了自动识别 Spotify 专辑类型的功能
