/**
 * AI大模型API接入模块
 * 支持多模型接入、安全管理、错误处理等功能
 */

class AIModule {
    constructor() {
        this.config = {
            apiKeys: {},
            defaultModel: 'openai',
            timeout: 30000,
            maxRetries: 3,
            rateLimit: {
                maxRequests: 60,
                timeWindow: 60000 // 1分钟
            }
        };
        this.requestCount = 0;
        this.lastResetTime = Date.now();
        this.initialize();
    }

    // 初始化配置
    initialize() {
        this.loadConfig();
        this.setupRateLimit();
    }

    // 加载配置
    loadConfig() {
        const savedConfig = localStorage.getItem('aiConfig');
        if (savedConfig) {
            try {
                const config = JSON.parse(savedConfig);
                this.config = { ...this.config, ...config };
            } catch (error) {
                console.error('加载AI配置失败:', error);
            }
        }
    }

    // 保存配置
    saveConfig() {
        localStorage.setItem('aiConfig', JSON.stringify(this.config));
    }

    // 设置速率限制
    setupRateLimit() {
        setInterval(() => {
            if (Date.now() - this.lastResetTime >= this.config.rateLimit.timeWindow) {
                this.requestCount = 0;
                this.lastResetTime = Date.now();
            }
        }, 1000);
    }

    // 添加API密钥
    addApiKey(model, key) {
        this.config.apiKeys[model] = this.encryptKey(key);
        this.saveConfig();
    }

    // 获取API密钥
    getApiKey(model) {
        const encryptedKey = this.config.apiKeys[model];
        return encryptedKey ? this.decryptKey(encryptedKey) : null;
    }

    // 加密密钥（简单加密，实际项目中应使用更安全的方法）
    encryptKey(key) {
        return btoa(key);
    }

    // 解密密钥
    decryptKey(encryptedKey) {
        return atob(encryptedKey);
    }

    // 设置默认模型
    setDefaultModel(model) {
        this.config.defaultModel = model;
        this.saveConfig();
    }

    // 检查速率限制
    checkRateLimit() {
        if (this.requestCount >= this.config.rateLimit.maxRequests) {
            throw new Error('API调用频率超过限制');
        }
        this.requestCount++;
    }

    // 智能重试机制
    async retryWithBackoff(fn, retries = this.config.maxRetries) {
        let lastError;
        for (let i = 0; i < retries; i++) {
            try {
                return await fn();
            } catch (error) {
                lastError = error;
                // 指数退避策略
                const delay = Math.pow(2, i) * 1000;
                console.log(`请求失败，${delay}ms后重试...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw lastError;
    }

    // 通用API调用方法
    async callApi(model, params) {
        this.checkRateLimit();
        
        const apiKey = this.getApiKey(model);
        if (!apiKey) {
            throw new Error(`未配置${model}的API密钥`);
        }

        let url, headers, body;

        switch (model) {
            case 'openai':
                url = 'https://api.openai.com/v1/chat/completions';
                headers = {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                };
                body = {
                    model: 'gpt-3.5-turbo',
                    messages: params.messages,
                    temperature: params.temperature || 0.7
                };
                break;
            
            case 'anthropic':
                url = 'https://api.anthropic.com/v1/messages';
                headers = {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey
                };
                body = {
                    model: 'claude-3-sonnet-20240229',
                    messages: params.messages,
                    temperature: params.temperature || 0.7
                };
                break;
            
            case 'deepseek':
                url = 'https://api.deepseek.com/v1/chat/completions';
                headers = {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                };
                body = {
                    model: 'deepseek-chat',
                    messages: params.messages,
                    temperature: params.temperature || 0.7
                };
                break;
            
            case 'baidu':
                url = 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions';
                headers = {
                    'Content-Type': 'application/json'
                };
                // 百度API需要在URL中添加access_token
                const accessToken = await this.getBaiduAccessToken(apiKey);
                url += `?access_token=${accessToken}`;
                body = {
                    messages: params.messages,
                    temperature: params.temperature || 0.7
                };
                break;
            
            default:
                throw new Error(`不支持的模型: ${model}`);
        }

        return this.retryWithBackoff(async () => {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify(body),
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(`API调用失败: ${errorData.error?.message || response.statusText}`);
                }

                const data = await response.json();
                return this.normalizeResponse(model, data);
            } catch (error) {
                clearTimeout(timeoutId);
                if (error.name === 'AbortError') {
                    throw new Error('API请求超时');
                }
                throw error;
            }
        });
    }

    // 获取百度API的access_token
    async getBaiduAccessToken(apiKey) {
        // 实际项目中需要实现百度API的access_token获取逻辑
        // 这里简化处理
        return apiKey;
    }

    // 标准化响应格式
    normalizeResponse(model, data) {
        switch (model) {
            case 'openai':
                return {
                    text: data.choices[0].message.content,
                    model: data.model,
                    usage: data.usage
                };
            
            case 'anthropic':
                return {
                    text: data.content[0].text,
                    model: data.model,
                    usage: data.usage
                };
            
            case 'deepseek':
                return {
                    text: data.choices[0].message.content,
                    model: data.model,
                    usage: data.usage
                };
            
            case 'baidu':
                return {
                    text: data.result,
                    model: data.model,
                    usage: data.usage
                };
            
            default:
                return data;
        }
    }

    // 奖状照片识别 - 增强版
    async recognizeCertificate(imageData) {
        const messages = [
            {
                role: 'system',
                content: `你是一个专业的奖状识别助手，专门用于识别各种类型的奖状、证书和荣誉证明。请仔细分析图片中的以下内容：

**识别要求：**
1. **奖状类型**：根据内容判断（学术类、体育类、艺术类、科技类、社会实践类、其他）
2. **奖状标题**：识别奖状的完整标题，如"荣誉证书"、"奖状"、"获奖证书"等
3. **颁发机构**：识别颁发单位的全称，如"某某学校"、"某某教育局"、"某某组委会"等
4. **获奖人姓名**：识别获奖人的完整姓名
5. **奖项名称**：识别具体的奖项名称，如"一等奖"、"优秀奖"、"特等奖"等
6. **颁发日期**：识别颁发日期，格式化为YYYY-MM-DD
7. **奖项级别**：识别奖项级别（国家级、省级、市级、县级、校级等）
8. **详细描述**：简要描述奖状的主要内容和背景
9. **边框样式**：描述奖状的边框特征（如红色边框、金色边框、花纹边框等）
10. **印章标识**：识别印章内容（如"某某学校公章"、"某某组委会"等）
11. **置信度**：评估识别结果的准确度（0-100）

**注意事项：**
- 仔细辨认图片中的文字，特别是手写体和印章文字
- 注意识别奖状的整体布局和设计风格
- 如果某些信息无法识别，请标注"未识别"
- 确保日期格式统一为YYYY-MM-DD
- 奖项级别根据颁发机构和奖项性质综合判断`
            },
            {
                role: 'user',
                content: `请识别以下奖状图片，并按照指定格式返回完整信息：

${imageData}

**必须按照以下格式返回（每个字段占一行）：**
类型：[学术类/体育类/艺术类/科技类/社会实践类/其他]
标题：[奖状标题]
颁发机构：[颁发机构全称]
获奖人：[获奖人姓名]
奖项：[奖项名称]
级别：[国家级/省级/市级/县级/校级/其他]
日期：[颁发日期，格式YYYY-MM-DD]
边框样式：[边框特征描述]
印章标识：[印章内容]
描述：[详细描述]
置信度：[0-100]

请确保信息准确完整，特别是日期和颁发机构。`
            }
        ];

        try {
            const result = await this.callApi(this.config.defaultModel, {
                messages: messages,
                temperature: 0.2, // 降低温度以获得更确定的结果
                max_tokens: 1000
            });

            return this.parseRecognitionResult(result.text);
        } catch (error) {
            console.error('奖状识别失败:', error);
            throw new Error('奖状识别失败: ' + error.message);
        }
    }

    // 解析识别结果 - 增强版
    parseRecognitionResult(text) {
        const lines = text.split('\n');
        const result = {
            type: '其他',
            title: '',
            name: '', // 奖项名称
            organization: '',
            recipient: '', // 获奖人
            level: '', // 奖项级别
            date: '',
            borderStyle: '', // 边框样式
            seal: '', // 印章标识
            description: '',
            confidence: 0
        };

        lines.forEach(line => {
            line = line.trim();
            if (line.startsWith('类型：') || line.startsWith('**类型：**')) {
                result.type = line.replace(/^(类型|\*\*类型：\*\*)：?/, '').trim();
            } else if (line.startsWith('标题：') || line.startsWith('**标题：**')) {
                result.title = line.replace(/^(标题|\*\*标题：\*\*)：?/, '').trim();
            } else if (line.startsWith('奖项：') || line.startsWith('**奖项：**')) {
                result.name = line.replace(/^(奖项|\*\*奖项：\*\*)：?/, '').trim();
            } else if (line.startsWith('颁发机构：') || line.startsWith('**颁发机构：**')) {
                result.organization = line.replace(/^(颁发机构|\*\*颁发机构：\*\*)：?/, '').trim();
            } else if (line.startsWith('获奖人：') || line.startsWith('**获奖人：**')) {
                result.recipient = line.replace(/^(获奖人|\*\*获奖人：\*\*)：?/, '').trim();
            } else if (line.startsWith('级别：') || line.startsWith('**级别：**')) {
                result.level = line.replace(/^(级别|\*\*级别：\*\*)：?/, '').trim();
            } else if (line.startsWith('日期：') || line.startsWith('**日期：**')) {
                result.date = line.replace(/^(日期|\*\*日期：\*\*)：?/, '').trim();
            } else if (line.startsWith('边框样式：') || line.startsWith('**边框样式：**')) {
                result.borderStyle = line.replace(/^(边框样式|\*\*边框样式：\*\*)：?/, '').trim();
            } else if (line.startsWith('印章标识：') || line.startsWith('**印章标识：**')) {
                result.seal = line.replace(/^(印章标识|\*\*印章标识：\*\*)：?/, '').trim();
            } else if (line.startsWith('描述：') || line.startsWith('**描述：**')) {
                result.description = line.replace(/^(描述|\*\*描述：\*\*)：?/, '').trim();
            } else if (line.startsWith('置信度：') || line.startsWith('**置信度：**')) {
                const confidenceStr = line.replace(/^(置信度|\*\*置信度：\*\*)：?/, '').trim();
                result.confidence = parseInt(confidenceStr) || 0;
            }
        });

        // 清理结果，移除可能的Markdown标记
        Object.keys(result).forEach(key => {
            if (typeof result[key] === 'string') {
                result[key] = result[key].replace(/\*\*/g, '').trim();
            }
        });

        return result;
    }

    // 批量识别奖状
    async batchRecognizeCertificates(images) {
        const results = [];
        for (const image of images) {
            try {
                const result = await this.recognizeCertificate(image);
                results.push({ success: true, result: result });
            } catch (error) {
                results.push({ success: false, error: error.message });
            }
        }
        return results;
    }
}

// 导出单例
const aiModule = new AIModule();
window.aiModule = aiModule;