# youandme · 两个人

情侣微信小程序。用微信开发者工具导入项目根目录，微信 AppID 为 `wxc8154defa76dddeb`。原生前端在 `miniprogram/`，三张设计稿在 `design/`。支付宝云后端在 `uniCloud-alipay/cloudfunctions/youandme/`。

## 本机运行

开发版登录页提供「进入本机演示」。在「我们」页切换演示成员，可以分别发布动态、投票或写留言。体验版和正式版使用微信登录。运行 `node --test` 执行测试，运行 `node scripts/sync-demo.js --check` 检查演示与服务端业务逻辑的一致性。修改业务模块后用 `node scripts/sync-demo.js` 更新演示。

## 云端配置

| 项目 | 配置 |
| --- | --- |
| 服务商和空间 | uniCloud 支付宝云，`youandme`，`env-00jy73byhpm2` |
| DCloud 应用 | `youandme`，`__UNI__1C736F9` |
| 云函数 | `youandme`，Node.js 18，HTTP 路径 `/youandme` |
| 云数据库 | `youandme`，客户端读、创建、修改、删除均为 false。复合索引 `scope_id` 按 `scope`、`_id` 升序排列 |
| 内置云存储 | 根目录下的 `youandme/` 设为私有。云函数只写入 AES-256-GCM 密文 |
| 体验版 request 合法域名 | `https://env-00jy73byhpm2.dev-hz.cloudbasefunction.cn` |
| 正式版 request 合法域名 | 在同一空间绑定已在阿里云接入备案的 HTTPS 域名，再设置 `miniprogram/settings.js` 的 `releaseEndpoint`，包含路径 `/youandme` |

## 地点搜索与坐标回填

在[腾讯位置服务控制台](https://lbs.qq.com/console/key.html)为项目开通 WebService API 的关键词输入提示和逆地址解析。把 Key 保存到 `youandme` 云函数的 `TENCENT_MAP_KEY` 环境变量。若开启 SN 签名校验，把 SecretKey 保存为 `TENCENT_MAP_SK`。凭据由云函数使用，微信前端沿用已有的 request 域名。

点地图已标注的地标可直接填名。设置地图 Key 后，搜索也会返回腾讯地图的公开地点，点空白处可以按坐标回填附近地名或地址。未配置 Key 时，仍可搜索两人已保存的地点、点地图和编辑名称。使用个人免费配额时，保持超量付费关闭。

本空间本期免费套餐到 2026-12-28 23:59:59。资源上限保持在套餐的 100%。前台进入即检查版本，本人写入后刷新，近期有变更时约 12 秒再查；持续空闲时逐步延长到 10 分钟，后台停止。三个主页面支持下拉刷新。单个资源周期有 15,000 次云函数调用，照片的上传、下载和带宽另计。

## 部署与微信联调

1. 用空间所有者的 DCloud 账号登录 HBuilderX，导入根目录并将 `uniCloud-alipay` 关联至上述空间。仅上传 `cloudfunctions/youandme`，在云函数详情核对 URL 化路径及版本。数据库和索引文件在 `uniCloud-alipay/database/`。
2. 在该函数详情的「环境变量」设置 `WECHAT_APP_SECRET` 为上述微信小程序的 AppSecret。前端仅发送 `wx.login` 的一次性 code。服务端向微信换取身份，在受限集合中保存自动生成的签名和加密根密钥。保留 `server_credentials_v1` 记录以便重新登录后识别同一用户、读取已存照片。
3. 在微信公众平台该小程序的「开发管理 → 开发设置 → 服务器域名」追加上表对应的 request 域名，保留已有配置。开发者工具刷新域名信息后重新编译。照片经同一 HTTPS 云函数返回，客户端无需直连云存储。在公众平台配好实际使用的照片、昵称、头像、选取地点等隐私说明及接口权限。
4. 用微信 A 创建邀请码，让 B 和 C 尝试加入；核对仅一方成功。A 发布照片并重复提交，在另一台成员手机下拉刷新，应只有一条动态。另一成员回复并从动态创建心愿，A 应可看到同一心愿。使用独立第三个微信身份确认无法获取原空间内容、修改心愿、读取照片。联调用专用测试记录。
5. 从喜欢星球创建心愿，约定日期与地点，标记做过，再通过地图与日历打开同一回忆。验证无地点的心愿也能完成。记录两台手机与三个微信账号的实测结果。
6. 用同一 Git 版本上传微信开发版，在公众平台「版本管理」设为体验版。体验通过后提交审核，审核通过后发布并核对线上版本号。

本次实际操作与平台状态见 [验收记录](docs/verification.md)。云端接口和存储行为依据 [DCloud 云函数 URL 化](https://doc.dcloud.net.cn/uniCloud/http)、[云存储](https://doc.dcloud.net.cn/uniCloud/storage/dev) 和 [环境变量](https://doc.dcloud.net.cn/uniCloud/cf-env-variables.html)。

## 个人资料、纪念日与提醒

「我们」左上角打开设置和消息。纪念日按北京时间的自然日计算，默认从配对当天开始。双方修改时校验旧日期。修改自己的昵称和头像不改变账号 ID。新动态、回复、心愿在已有房间版本上记录消息序号，只有对方看到未读。全部已读只推进当前账号的进度，不回填历史记录。

微信推送为可选功能。默认使用已添加的日历类一次性模板「每日记录提醒」（动态和回复共用，thing2、thing4）和「计划发起提醒」（新心愿，thing1、thing5）。template-ids.json 仅存放客户端可见的模板 ID。服务端环境变量 YAM_SUBSCRIPTIONS 可覆盖映射，设为 {} 时停用。替换模板时按实际字段修改以下示例，extra 和 note 为第二个文字字段及其固定值。

    {"post":{"id":"每日记录提醒ID","field":"thing2","extra":"thing4","note":"双人日常有更新"},"reply":{"id":"每日记录提醒ID","field":"thing2","extra":"thing4","note":"双人日常有更新"},"wish":{"id":"计划发起提醒ID","field":"thing1","extra":"thing5","note":"另一半"}}

复用 WECHAT_APP_SECRET，不写入客户端。默认打开体验版，正式发布后切换 YAM_WECHAT_STAGE 为 formal。单次订阅仅保留下一次发送机会，同一模板供多个事件共用时只发送最先发生的一个。发送失败不自动重发，站内记录保留。真机验收时分别授权和拒绝，确认消息仅发给订阅的配对成员，未授权的类型只在站内显示。
