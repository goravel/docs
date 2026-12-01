import { computed } from 'vue'
import { useData, useRoute } from 'vitepress'
import { useLangs } from 'vitepress/dist/client/theme-default/composables/langs.js'

type Dict = Record<string, string>

const zh_CN: Dict = {
  Route: '路由',
  Middleware: '中间件',
  Controller: '控制器',
  Service: '服务',
  Response: '响应',
  Routing: '路由',
  Validation: '验证',
  Queues: '队列',
  Events: '事件',
  Scheduling: '调度',
  Cache: '缓存',
  Testing: '测试',
  'Switch theme': '切换主题',
  'HTTP layer': 'HTTP 层',
  'Application layer': '应用层',
  'Core layer': '核心层',
  'Data layer': '数据层',
  'Async layer': '异步层',
  'Familiar structure.': '熟悉的结构',
  'Native Go.': '原生的 Go',
  'Routing, an ORM, validation, queues, events and cache, in one framework.':
    '路由、ORM、验证、队列、事件与缓存，尽在一个框架之中。',
  'Get started': '快速开始',
  'Compare with Laravel': '与 Laravel 对比',
  'Start with the core.': '从核心开始',
  'facades installed': '个门面已安装',
  'Open source.': '开源',
  'WeChat group': '微信群',
  'Support with WeChat': '微信赞赏',
  'A Go framework with the structure of Laravel.': '拥有 Laravel 结构的 Go 框架。',
  Concepts: '概念',
  'Install steps': '安装步骤',
  'WeChat group QR code': '微信群二维码',
  'WeChat reward QR code': '微信赞赏二维码',
  'GitHub stars': 'GitHub 星标',
  contributors: '贡献者',
  forks: '复刻',
  Documentation: '文档',
  Project: '项目',
  Community: '社区',
  Installation: '安装',
  ORM: 'ORM',
  'Release Notes': '发行说明',
  'Upgrading To v1.18': '升级到 v1.18',
  'Compare With Laravel': '与 Laravel 对比',
  'Contribution Guide': '贡献指南',
  'Privacy Policy': '隐私政策',
  Contribute: '参与贡献',
  'This page does not exist.': '页面不存在。',
  'It may have moved in a newer version of the docs, or the address may be wrong.': '它可能已在新版文档中移动，或者地址有误。',
  'Go to the documentation': '前往文档',
  'Try these': '试试这些',
  'Upgrading To v1.18 From v1.17': '从 v1.17 升级到 v1.18',
  'Excellent Packages': '优秀扩展包',
  'Familiar facades, familiar method names': '熟悉的门面，熟悉的方法名',
  'The same file layout, artisan included': '相同的目录结构，自带 artisan',
  'Laravel, line for line.': '与 Laravel 一致的风格',
  'facades. One framework.': '个模块 一个框架',
  'One process': '一个进程',
  'HTTP, gRPC, queue, scheduler and telemetry start together.': 'HTTP、gRPC、队列、调度与遥测一同启动。',
  'Gin or Fiber': 'Gin 或 Fiber',
  'Real databases in tests': '用真实数据库测试',
  'OpenTelemetry traces, metrics and logs.': 'OpenTelemetry 链路、指标与日志。',
  'One binary': '一个二进制文件',
  'Upload the binary and your .env. No runtime to install.': '上传二进制文件和 .env 即可，无需安装运行时。',
  'Runs on gin. Install fiber, change one line.': '默认使用 gin。安装 fiber，改一行配置即可切换。',
  'Postgres or Redis in Docker, from inside a test.': '在测试中通过 Docker 启动 Postgres 或 Redis。',
  'Agents and tools for OpenAI, Anthropic and Gemini.': '支持 OpenAI、Anthropic 与 Gemini 的智能体和工具。',
  'Goravel Lite ships only the essentials. Add the rest when you need them.': 'Goravel Lite 只包含必要的门面，其余按需安装。',
  new: '新',
  Copy: '复制',
  Copied: '已复制',
  Releases: '版本发布',
  release: '发布',
  'bug fixes': '缺陷修复',
  planned: '计划中',
  ended: '已结束',
  today: '今天',
  'Core team': '核心团队',
  'more contributors': '位其他贡献者',
  'Star on GitHub': '在 GitHub 上 Star',
  'MIT licensed': 'MIT 许可',
  'Join Discord': '加入 Discord',
  'Questions and discussion': '提问与讨论',
  Sponsor: '赞助',
  'Features earn a T‑shirt': '贡献功能可获得 T 恤',
  'Enterprise support.': '企业支持',
  'Priority, production and dedicated subscription plans, each with a stated response window. Support is a service, not a software license: the framework stays MIT licensed and free.':
    '优先支持、生产保障与尊享专属三档订阅，每一档都有明确的响应时限。订阅的是人工支持服务，不是软件授权：框架永久以 MIT 协议开源免费。',
  'Compare support plans': '订阅套餐对比',
  'per month': '/ 月',
  'Billed annually': '年付',
  'Most popular': '推荐',
  Included: '包含',
  'Not included': '未包含',
  Item: '服务项',
  Price: '价格',
  Priority: '优先支持',
  Production: '生产保障',
  Dedicated: '尊享专属',
  Save: '省',
  months: '个月',
  Coverage: '支持范围',
  '1 production app': '1 个生产应用',
  '3 production apps': '3 个生产应用',
  '10 production apps': '10 个生产应用',
  'Support hours': '服务时段',
  'First response': '首次响应',
  'Within 2 hours': '2 小时内',
  'Technical review': '技术评审',
  'Upgrade assistance': '升级协助',
  '1 per year': '每年 1 次',
  '2 per year': '每年 2 次',
  '3 per year': '每年 3 次',
  '4 per year': '每年 4 次',
  '6 per year': '每年 6 次',
  'Expedited patch': '加急补丁',
  'Maintenance extension': '维护期延长',
  'Official 12 months': '官方 12 个月',
  '+6 months (18 total)': '+6 个月（共 18 个月）',
  '+12 months (24 total)': '+12 个月（共 24 个月）'
}

const DICTS: Record<string, Dict> = { zh_CN }

export function useI18n() {
  const { site, localeIndex } = useData()
  const route = useRoute()
  const { localeLinks, currentLang } = useLangs({ correspondingLink: true })
  const dict = computed(() => DICTS[localeIndex.value] ?? {})

  const tr = (en: string) => dict.value[en] ?? en

  const currency = computed(() => (localeIndex.value === 'zh_CN' ? 'CNY' : 'USD'))
  const priceLocale = computed(() => (localeIndex.value === 'zh_CN' ? 'zh-CN' : 'en-US'))

  const formatPrice = (amount: Record<'cny' | 'usd', number>) =>
    new Intl.NumberFormat(priceLocale.value, {
      style: 'currency',
      currency: currency.value,
      maximumFractionDigits: 0
    }).format(localeIndex.value === 'zh_CN' ? amount.cny : amount.usd)

  // a docs path in the current language; links that leave the site pass through
  const link = (path: string) => (localeIndex.value === 'root' || !path.startsWith('/') ? path : `/${localeIndex.value}${path}`)

  // every language, each linking to this page in that language
  const languages = computed(() =>
    Object.values(site.value.locales).map(({ label }) => ({
      text: label!,
      link: localeLinks.value.find((l) => l.text === label)?.link ?? route.path,
      selected: label === currentLang.value.label
    }))
  )

  return { tr, link, languages, currentLang, formatPrice }
}
