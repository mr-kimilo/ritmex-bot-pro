/**
 * 代理配置自动初始化
 * 此文件在导入时自动执行代理初始化
 */
import { ProxyAgent, setGlobalDispatcher } from 'undici';

// 获取代理 URL
function getProxyUrl(): string | null {
  // 1. 首先检查环境变量
  const envProxy = process.env.HTTP_PROXY || process.env.HTTPS_PROXY || 
                   process.env.http_proxy || process.env.https_proxy;
  if (envProxy) return envProxy;
  
  // 2. 检查自定义代理配置
  const customProxy = process.env.ASTER_PROXY || process.env.TRADING_PROXY;
  if (customProxy) return customProxy;
  
  // 3. 默认使用常见的本地代理（如 Clash）
  // 如果不需要代理，设置环境变量 NO_PROXY=1
  if (process.env.NO_PROXY === '1' || process.env.NO_PROXY === 'true') {
    return null;
  }
  
  // 默认代理地址（Clash 默认端口）
  return 'http://127.0.0.1:7890';
}

// 自动初始化代理
const proxyUrl = getProxyUrl();
if (proxyUrl) {
  try {
    const proxyAgent = new ProxyAgent(proxyUrl);
    setGlobalDispatcher(proxyAgent);
    console.log(`🌐 网络代理已启用: ${proxyUrl}`);
  } catch (error) {
    console.warn(`⚠️ 代理配置失败，将直接连接: ${error}`);
  }
} else {
  console.log('🌐 未配置代理，直接连接网络');
}
