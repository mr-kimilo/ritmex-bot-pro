/**
 * 网络代理配置模块
 * 用于配置 Node.js 原生 fetch 使用系统代理
 */
import { ProxyAgent, setGlobalDispatcher } from 'undici';

/**
 * 初始化代理设置
 * 从环境变量或系统设置读取代理配置
 */
export function initializeProxy(): void {
  const proxyUrl = process.env.HTTP_PROXY || process.env.HTTPS_PROXY || process.env.http_proxy || process.env.https_proxy;
  
  if (proxyUrl) {
    try {
      const proxyAgent = new ProxyAgent(proxyUrl);
      setGlobalDispatcher(proxyAgent);
      console.log(`🌐 已配置网络代理: ${proxyUrl}`);
    } catch (error) {
      console.warn(`⚠️ 代理配置失败: ${error}`);
    }
  } else {
    // 尝试检测系统代理（Windows）
    const systemProxy = detectSystemProxy();
    if (systemProxy) {
      try {
        const proxyAgent = new ProxyAgent(systemProxy);
        setGlobalDispatcher(proxyAgent);
        console.log(`🌐 已配置系统代理: ${systemProxy}`);
      } catch (error) {
        console.warn(`⚠️ 系统代理配置失败: ${error}`);
      }
    }
  }
}

/**
 * 检测 Windows 系统代理设置
 */
function detectSystemProxy(): string | null {
  // 可以从注册表读取，但这里使用简单的方法
  // 默认返回常见的代理端口
  if (process.platform === 'win32') {
    // 常见的代理端口列表
    const commonProxies = [
      'http://127.0.0.1:7890',  // Clash
      'http://127.0.0.1:1080',  // Shadowsocks
      'http://127.0.0.1:8080',  // 通用
    ];
    
    // 这里可以添加更复杂的检测逻辑
    // 暂时返回 null，让用户通过环境变量配置
    return null;
  }
  return null;
}

/**
 * 手动设置代理
 */
export function setProxy(proxyUrl: string): void {
  try {
    const proxyAgent = new ProxyAgent(proxyUrl);
    setGlobalDispatcher(proxyAgent);
    console.log(`🌐 代理已设置: ${proxyUrl}`);
  } catch (error) {
    console.error(`❌ 代理设置失败: ${error}`);
    throw error;
  }
}
