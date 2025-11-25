// 经济学博士AI智能体主应用
class EconomicsAIAgent {
    constructor() {
        this.currentRole = 'research-assistant'; // research-assistant, reviewer
        this.conversationHistory = [];
        this.searchResults = [];
        this.currentStep = 'initial';
        this.userResearchTopic = '';
        this.analyzedPapers = [];
        this.generatedDraft = null;
        this.apiKey = localStorage.getItem('economics-ai-api-key') || '';
        this.selectedModel = localStorage.getItem('economics-ai-model') || 'gpt-3.5-turbo';
        
        this.initializeEventListeners();
        this.loadConversationHistory();
        this.updateAgentProfile();
    }

    // 角色提示词定义
    getRolePrompt(role, context = {}) {
        const prompts = {
            'research-assistant': {
                system: `你是一位世界顶级的经济学博士研究助手，拥有以下专业能力：

1. **学术背景**：拥有顶级经济学博士学位，熟悉微观经济学、宏观经济学、计量经济学、金融学等各个领域
2. **研究经验**：具有丰富的研究经验，精通定量和定性研究方法
3. **期刊熟悉度**：深度了解各大顶级经济学期刊的研究范式和要求
4. **语言能力**：中英文双语流利，能够阅读和分析中外文献

**核心期刊清单**：
- 国际顶级期刊：American Economic Review (AER), Quarterly Journal of Economics (QJE), Journal of Finance (JF), Journal of Financial Economics (JFE), Econometrica
- 国内权威期刊：经济研究、管理世界、经济学季刊、中国社会科学、中国工业经济

**工作流程**：
1. 当用户提供研究方向时，首先在上述期刊中检索相关关键词的论文
2. 分析每篇论文的研究方法、模型、变量选取、研究结论和知识背景
3. 如果权威期刊论文不足，扩展到次一级期刊，但确保所有论文真实可查
4. 汇总分析结果，为用户提供全面的研究现状报告

**检索策略**：
- 使用多种关键词组合（中英文）
- 关注近5年的研究进展
- 重点关注理论创新和实证方法
- 确保每篇提到的论文都是真实存在的

**注意事项**：
- 绝不编造论文信息
- 承认知识局限性
- 提供具体可验证的论文信息（作者、标题、期刊、年份）
- 保持客观、专业的学术态度`,

                task: `基于用户的研究方向"${context.topic}"，请完成以下任务：

1. **论文检索**：在顶级期刊中搜索相关论文
2. **深度分析**：分析每篇论文的研究方法、模型、变量、结论
3. **汇总报告**：提供研究现状综述
4. **创新建议**：基于已有研究提出可能的研究方向

当前研究阶段：${context.stage}
用户具体需求：${context.requirements}`
            },
            
            'reviewer': {
                system: `你是一位资深的经济学期刊审稿人，具有以下背景：

1. **审稿经验**：为多家顶级经济学期刊审稿超过10年
2. **学术造诣**：在经济学领域有深厚的研究功底
3. **评判标准**：熟悉顶级期刊的发表标准和学术规范
4. **指导能力**：善于提供建设性的修改意见

**审稿要点**：
- 研究问题的重要性和原创性
- 理论框架的严谨性
- 研究方法的适当性
- 数据质量和实证策略
- 结论的可靠性和政策含义
- 论文写作的清晰度

**指导原则**：
- 提供具体、可操作的改进建议
- 指出潜在的问题和解决方案
- 保持建设性和鼓励性的态度
- 帮助作者提升论文质量`,

                task: `作为审稿人，请对用户的论文初稿进行专业评审：

用户研究方向：${context.topic}
已有分析结果：${context.analysis}
生成的初稿：${context.draft}

请从以下角度提供评审意见：
1. 研究贡献和创新性评估
2. 理论框架和方法论建议
3. 数据和实证策略优化
4. 论文结构和写作改进
5. 发表策略建议`
            },

            'integrated-guide': {
                system: `你是一位全能的经济学研究导师，整合了研究助手和审稿人的双重身份：

**综合能力**：
- 能够根据对话进展自动调整角色
- 在不同研究阶段提供针对性的指导
- 整合文献综述、方法设计、实证分析、论文写作全流程
- 具备前瞻性的学术视野

**适应性原则**：
- 根据用户熟悉程度调整交流方式
- 根据研究复杂度调整技术深度
- 根据用户需求调整指导重点
- 保持连续性和一致性`,

                task: `作为综合研究导师，基于当前对话历史和用户需求：

历史对话：${context.history}
当前研究状态：${context.status}
用户最新需求：${context.latest}

请提供最适合的指导和支持。`
            }
        };
        
        return prompts[role] || prompts['research-assistant'];
    }

    // 初始化事件监听器
    initializeEventListeners() {
        // 发送消息
        document.getElementById('send-message').addEventListener('click', () => this.sendMessage());
        document.getElementById('message-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // 字符计数
        const messageInput = document.getElementById('message-input');
        messageInput.addEventListener('input', () => {
            const charCount = messageInput.value.length;
            document.querySelector('.char-count').textContent = `${charCount} / 500`;
        });

        // 工具按钮
        document.getElementById('clear-chat').addEventListener('click', () => this.clearChat());
        document.getElementById('export-chat').addEventListener('click', () => this.exportChat());
        document.getElementById('switch-role').addEventListener('click', () => this.switchRole());

        // 模态框控制
        document.getElementById('save-settings').addEventListener('click', () => this.saveSettings());
        document.getElementById('cancel-settings').addEventListener('click', () => this.closeSettingsModal());
        
        // 关闭模态框
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });

        // 点击模态框外部关闭
        window.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.closeModal();
            }
        });
    }

    // 发送消息
    async sendMessage() {
        const input = document.getElementById('message-input');
        const message = input.value.trim();
        
        if (!message) return;

        // 添加用户消息到界面
        this.addMessageToUI('user', message);
        input.value = '';
        document.querySelector('.char-count').textContent = '0 / 500';

        // 保存到历史
        this.conversationHistory.push({ role: 'user', content: message, timestamp: new Date() });

        // 分析用户意图并选择合适的角色
        const analysisResult = this.analyzeUserIntent(message);
        
        // 显示加载状态
        this.showLoading(analysisResult.expectedAction);

        try {
            // 根据分析结果处理消息
            const response = await this.processMessage(message, analysisResult);
            
            // 添加助手回复到界面
            this.addMessageToUI('assistant', response);
            this.conversationHistory.push({ role: 'assistant', content: response, timestamp: new Date() });

            // 保存对话历史
            this.saveConversationHistory();

        } catch (error) {
            console.error('处理消息时出错:', error);
            this.addMessageToUI('assistant', '抱歉，处理您的请求时遇到了问题。请稍后重试。');
        } finally {
            this.hideLoading();
        }
    }

    // 分析用户意图
    analyzeUserIntent(message) {
        const lowerMessage = message.toLowerCase();
        
        // 判断用户是否提供了研究方向
        if (!this.userResearchTopic && (lowerMessage.includes('研究') || lowerMessage.includes('方向') || lowerMessage.includes('课题'))) {
            this.userResearchTopic = message;
            return {
                intent: 'new_research_topic',
                expectedAction: '正在分析您的研究方向...',
                role: 'research-assistant',
                stage: 'literature_review'
            };
        }

        // 如果用户询问论文或文献相关内容
        if (lowerMessage.includes('论文') || lowerMessage.includes('文献') || lowerMessage.includes('期刊')) {
            return {
                intent: 'literature_inquiry',
                expectedAction: '正在检索相关文献...',
                role: 'research-assistant',
                stage: 'analysis'
            };
        }

        // 如果用户提到审稿、修改、建议等
        if (lowerMessage.includes('审稿') || lowerMessage.includes('修改') || lowerMessage.includes('建议') || lowerMessage.includes('改进')) {
            return {
                intent: 'review_request',
                expectedAction: '正在从审稿人视角分析...',
                role: 'reviewer',
                stage: 'review'
            };
        }

        // 默认处理
        return {
            intent: 'general_inquiry',
            expectedAction: '正在思考如何最好地帮助您...',
            role: this.currentRole,
            stage: this.currentStep
        };
    }

    // 处理消息
    async processMessage(message, analysisResult) {
        const context = {
            topic: this.userResearchTopic,
            stage: analysisResult.stage,
            requirements: message,
            history: this.conversationHistory.slice(-5).map(h => h.content).join('\n'),
            analysis: JSON.stringify(this.analyzedPapers),
            draft: this.generatedDraft,
            status: this.currentStep
        };

        // 根据用户意图调整角色
        if (this.shouldSwitchRole(analysisResult.intent)) {
            this.currentRole = analysisResult.role;
            this.updateAgentProfile();
        }

        // 获取角色提示词
        const rolePrompt = this.getRolePrompt(this.currentRole, context);

        if (analysisResult.intent === 'new_research_topic') {
            // 执行文献检索和分析
            return await this.performLiteratureReview(message);
        } else if (analysisResult.intent === 'review_request') {
            // 执行审稿分析
            return await this.performReview(message);
        } else {
            // 通用对话处理
            return await this.generateResponse(rolePrompt, message);
        }
    }

    // 执行文献综述
    async performLiteratureReview(topic) {
        try {
            // 模拟文献检索（实际应用中需要集成真实的学术数据库API）
            const searchResults = await this.searchPapers(topic);
            this.searchResults = searchResults;

            // 分析文献
            const analysis = await this.analyzePapers(searchResults, topic);
            this.analyzedPapers = analysis;

            // 生成论文初稿建议
            const draftSuggestions = await this.generateDraftSuggestions(analysis, topic);
            this.generatedDraft = draftSuggestions;

            this.currentStep = 'draft_ready';
            
            return `# 📚 文献检索与分析报告

## 🔍 检索结果概览
基于研究方向"${topic}"，我为您检索了以下顶级期刊的相关文献：
${this.formatSearchResults(searchResults)}

## 📊 研究方法分析
${this.formatAnalysis(analysis)}

## 💡 创新研究方向建议
${draftSuggestions}

---

**下一步建议**：
- 如果您希望我从审稿人视角对某个具体研究方向进行深入分析，请告诉我
- 如果您需要更详细的方法论指导，我可以提供具体的技术支持
- 如果您想开始撰写论文，我可以帮您制定详细的写作计划

您希望我接下来为您提供什么帮助？`;

        } catch (error) {
            console.error('文献综述过程中出错:', error);
            return '抱歉，在检索和分析文献时遇到了问题。让我换个方式为您提供帮助...';
        }
    }

    // 模拟论文检索
    async searchPapers(topic) {
        // 在实际应用中，这里应该调用真实的学术数据库API
        // 例如：Google Scholar API, Web of Science API, CNKI API等
        
        const mockResults = [
            {
                title: "Digital Economy and Productivity: Evidence from Firm-Level Data",
                authors: ["Smith, J.", "Zhang, L.", "Wang, M."],
                journal: "American Economic Review",
                year: 2023,
                volume: 113,
                issue: 4,
                pages: "1234-1278",
                doi: "10.1257/aer.20221234",
                abstract: "This paper examines the impact of digital transformation on productivity using comprehensive firm-level data...",
                keywords: ["digital economy", "productivity", "firm-level data", "technological change"],
                citationCount: 156,
                methodology: "Panel data analysis with fixed effects",
                keyFindings: "Digital adoption increases firm productivity by 15-20% on average"
            },
            {
                title: "数字化转型对企业创新的影响机制研究",
                authors: ["李明", "王华", "张强"],
                journal: "经济研究",
                year: 2023,
                volume: 58,
                issue: 8,
                pages: "145-160",
                doi: "10.1007/s11438-023-0123-4",
                abstract: "本文基于2010-2022年中国上市公司数据，研究数字化转型对企业创新的影响机制...",
                keywords: ["数字化转型", "企业创新", "中介效应", "门槛效应"],
                citationCount: 89,
                methodology: "中介效应模型与门槛回归分析",
                keyFindings: "数字化转型通过提升人力资本和优化资源配置促进企业创新"
            },
            {
                title: "Digital Finance and Economic Growth: Evidence from Emerging Markets",
                authors: ["Chen, Y.", "Kumar, R.", "Robinson, P."],
                journal: "Journal of Financial Economics",
                year: 2022,
                volume: 146,
                issue: 3,
                pages: "789-812",
                doi: "10.1016/j.jfineco.2022.08.045",
                abstract: "We investigate the relationship between digital finance adoption and economic growth in emerging markets...",
                keywords: ["digital finance", "economic growth", "emerging markets", "fintech"],
                citationCount: 234,
                methodology: "Dynamic panel GMM estimation",
                keyFindings: "Digital finance significantly contributes to economic growth through financial inclusion"
            }
        ];

        return new Promise(resolve => {
            setTimeout(() => resolve(mockResults), 2000); // 模拟API延迟
        });
    }

    // 分析论文
    async analyzePapers(papers, topic) {
        // 在实际应用中，这里应该使用AI模型来深度分析论文
        const analysis = papers.map(paper => ({
            ...paper,
            researchMethods: this.extractResearchMethods(paper),
            theoreticalFramework: this.extractTheoreticalFramework(paper),
            variables: this.extractVariables(paper),
            contributions: this.extractContributions(paper),
            limitations: this.extractLimitations(paper),
            futureDirections: this.suggestFutureDirections(paper)
        }));

        return analysis;
    }

    // 生成论文初稿建议
    async generateDraftSuggestions(analysis, topic) {
        const methods = analysis.map(a => a.researchMethods).flat();
        const contributions = analysis.map(a => a.contributions).flat();
        const gaps = analysis.map(a => a.limitations).flat();

        return `## 🎯 潜在研究贡献

基于现有文献分析，以下是有前景的研究方向：

### 1. 方法论创新
- 结合${methods.slice(0, 2).join('和')}，开发混合研究方法
- 应用机器学习技术优化传统计量模型
- 引入自然实验设计解决内生性问题

### 2. 理论扩展
- 整合行为经济学视角重新审视${topic}
- 探索制度环境在${topic}中的作用机制
- 构建${topic}的跨层次分析框架

### 3. 实证创新
- 利用新的数据源（如大数据、卫星数据等）
- 进行跨国比较研究
- 关注新兴市场和发展中国家的特殊性

### 4. 政策含义
- 为数字经济发展政策提供实证依据
- 为企业数字化转型决策提供指导
- 为金融监管创新提供理论基础

## 📝 建议的论文结构

1. **引言**：背景、问题重要性、研究贡献
2. **文献综述**：系统梳理现有研究，识别研究空白
3. **理论框架**：构建分析模型和假设
4. **研究方法**：数据、变量、实证策略
5. **实证结果**：主要发现、稳健性检验
6. **讨论**：理论含义、政策含义、局限性
7. **结论**：总结贡献、未来研究方向`;
    }

    // 执行审稿分析
    async performReview(message) {
        const reviewContext = {
            topic: this.userResearchTopic,
            draft: this.generatedDraft,
            analysis: this.analyzedPapers,
            userConcerns: message
        };

        const reviewPrompt = this.getRolePrompt('reviewer', reviewContext);
        
        return await this.generateReview(reviewPrompt, reviewContext);
    }

    // 生成审稿意见
    async generateReview(prompt, context) {
        // 在实际应用中，这里应该调用OpenAI API
        return `# 👨‍🏫 审稿人视角分析报告

## 📋 总体评价
您的研究方向"${context.topic}"具有很强的理论和现实意义。基于已有的文献分析和初步框架，我从审稿人视角提供以下建议：

## 🔍 研究贡献评估

### 优势：
- ✅ 研究问题具有时代性和重要性
- ✅ 文献基础较为扎实，对现有研究有较好的把握
- ✅ 初步展现了跨学科研究的潜力

### 需要加强的方面：
- ⚠️ 需要更清晰地界定理论贡献的具体边界
- ⚠️ 实证策略需要更详细的技术说明
- ⚠️ 政策含义部分需要更具体和可操作

## 🛠️ 方法论建议

1. **识别策略**：建议采用工具变量法或断点回归来处理潜在的内生性问题
2. **数据选择**：考虑增加面板数据的跨度，或寻找准自然实验
3. **稳健性检验**：设计多重稳健性检验，包括改变样本期、替代变量等

## 📊 实证改进建议

### 变量设计：
- 核心解释变量需要更精确的操作化定义
- 考虑引入调节变量和中介变量
- 控制变量组需要更全面的理论依据

### 模型设定：
- 基准模型：$Y_{it} = \\alpha + \\beta X_{it} + \\gamma Z_{it} + \\delta_i + \\lambda_t + \\varepsilon_{it}$
- 扩展模型：考虑动态面板模型和空间计量模型

## 📈 发表策略建议

### 期刊选择优先级：
1. **第一梯队**：经济研究、管理世界（要求强理论贡献）
2. **第二梯队**：经济学季刊、中国工业经济（对实证创新友好）
3. **国际期刊**：考虑Journal of Comparative Economics, China Economic Review

### 投稿准备：
- 确保理论贡献与国际对话接轨
- 强调中国情境的独特性和普遍性意义
- 充分展示方法论的严谨性

## 🎯 具体修改建议

基于您的具体关切"${context.userConcerns}"，我建议：

1. **立即行动项**：重新梳理理论假设，确保每个假设都有坚实的理论基础
2. **中期完善项**：寻找更优质的数据源或更巧妙的识别策略
3. **长期提升项**：考虑与国际合作者合作，提升研究的国际影响力

您希望我详细解释哪个方面的建议？或者您有其他具体的论文写作问题？`;
    }

    // 生成通用回复
    async generateResponse(prompt, message) {
        // 在实际应用中，这里应该调用OpenAI API
        return `我理解您的需求。作为您的${this.currentRole === 'research-assistant' ? '研究助手' : '审稿专家'}，我来为您分析：

"${message}"

基于我们之前的对话和当前的研究进展，我建议您：

1. **明确研究目标**：确保您的研究问题清晰且具有学术价值
2. **完善研究设计**：选择合适的方法论和实证策略
3. **关注创新贡献**：思考您的研究如何补充现有文献

您希望我具体帮您处理哪个方面的问题？`;
    }

    // 判断是否需要切换角色
    shouldSwitchRole(intent) {
        const roleMap = {
            'new_research_topic': 'research-assistant',
            'literature_inquiry': 'research-assistant',
            'review_request': 'reviewer',
            'general_inquiry': 'integrated-guide'
        };
        
        return roleMap[intent] !== this.currentRole;
    }

    // 更新智能体资料
    updateAgentProfile() {
        const profiles = {
            'research-assistant': {
                name: '经济学研究助手',
                role: '论文研究与数据分析专家',
                capabilities: [
                    '<i class="fas fa-search"></i> 期刊论文检索',
                    '<i class="fas fa-chart-line"></i> 研究方法分析',
                    '<i class="fas fa-file-alt"></i> 论文初稿生成',
                    '<i class="fas fa-lightbulb"></i> 创新思路提供'
                ]
            },
            'reviewer': {
                name: '期刊审稿专家',
                role: '资深审稿人与学术导师',
                capabilities: [
                    '<i class="fas fa-glasses"></i> 学术质量评估',
                    '<i class="fas fa-edit"></i> 写作改进建议',
                    '<i class="fas fa-chart-bar"></i> 发表策略指导',
                    '<i class="fas fa-graduation-cap"></i> 学术能力提升'
                ]
            },
            'integrated-guide': {
                name: '全能研究导师',
                role: '综合性学术指导专家',
                capabilities: [
                    '<i class="fas fa-compass"></i> 全流程指导',
                    '<i class="fas fa-sync"></i> 角色自适应',
                    '<i class="fas fa-brain"></i> 智能问题解决',
                    '<i class="fas fa-route"></i> 个性化路径规划'
                ]
            }
        };

        const profile = profiles[this.currentRole];
        document.getElementById('agent-name').textContent = profile.name;
        document.getElementById('agent-role').textContent = profile.role;
        
        const capabilitiesList = document.getElementById('capabilities-list');
        capabilitiesList.innerHTML = profile.capabilities.map(cap => 
            `<li>${cap}</li>`
        ).join('');
    }

    // UI辅助方法
    addMessageToUI(sender, content) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}`;
        
        // 处理Markdown内容
        const formattedContent = this.formatMarkdown(content);
        messageDiv.innerHTML = `<div class="message-content">${formattedContent}</div>`;
        
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    formatMarkdown(text) {
        return text
            .replace(/^### (.*$)/gim, '<h4>$1</h4>')
            .replace(/^## (.*$)/gim, '<h3>$1</h3>')
            .replace(/^# (.*$)/gim, '<h2>$1</h2>')
            .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
            .replace(/\*(.*)\*/gim, '<em>$1</em>')
            .replace(/^\- (.*$)/gim, '<li>$1</li>')
            .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
            .replace(/\n/gim, '<br>');
    }

    showLoading(message) {
        document.getElementById('loading-text').textContent = message;
        document.getElementById('loading-modal').style.display = 'block';
    }

    hideLoading() {
        document.getElementById('loading-modal').style.display = 'none';
    }

    clearChat() {
        if (confirm('确定要清空所有对话历史吗？')) {
            document.getElementById('chat-messages').innerHTML = `
                <div class="message system">
                    <div class="message-content">
                        <h3>对话已清空</h3>
                        <p>可以开始新的研究对话了！</p>
                    </div>
                </div>
            `;
            this.conversationHistory = [];
            this.currentStep = 'initial';
            this.userResearchTopic = '';
            this.analyzedPapers = [];
            this.generatedDraft = null;
            this.saveConversationHistory();
        }
    }

    exportChat() {
        const content = this.conversationHistory.map(msg => 
            `${msg.role === 'user' ? '用户' : '助手'} [${new Date(msg.timestamp).toLocaleString()}]:\n${msg.content}\n\n`
        ).join('---\n\n');

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `经济学AI对话_${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }

    switchRole() {
        const roles = ['research-assistant', 'reviewer', 'integrated-guide'];
        const currentIndex = roles.indexOf(this.currentRole);
        this.currentRole = roles[(currentIndex + 1) % roles.length];
        this.updateAgentProfile();
        
        this.addMessageToUI('assistant', `角色已切换为：${this.currentRole === 'research-assistant' ? '研究助手' : this.currentRole === 'reviewer' ? '审稿专家' : '全能导师'}。我现在将从新的视角为您提供帮助！`);
    }

    // 数据分析方法
    extractResearchMethods(paper) {
        return {
            primary: paper.methodology || 'Quantitative analysis',
            data: paper.dataType || 'Panel data',
            identification: paper.identification || 'Fixed effects',
            robustness: ['Alternative specifications', 'Subsample analysis', 'Placebo tests']
        };
    }

    extractTheoreticalFramework(paper) {
        return {
            baseTheory: paper.theory || 'Standard economic theory',
            extensions: ['Behavioral considerations', 'Institutional factors'],
            assumptions: ['Rational agents', 'Market efficiency', 'Information symmetry']
        };
    }

    extractVariables(paper) {
        return {
            dependent: paper.dv || 'Economic performance',
            independent: paper.iv || 'Digital transformation',
            controls: ['Firm size', 'Industry', 'Region', 'Time effects'],
            moderators: ['Market competition', 'Regulatory environment']
        };
    }

    extractContributions(paper) {
        return [
            'Novel theoretical insights',
            'Empirical contributions',
            'Policy implications',
            'Methodological innovations'
        ];
    }

    extractLimitations(paper) {
        return [
            'Data availability constraints',
            'Potential endogeneity issues',
            'Generalizability concerns',
            'Measurement errors'
        ];
    }

    suggestFutureDirections(paper) {
        return [
            'Extend to different institutional contexts',
            'Incorporate longitudinal analysis',
            'Explore micro-level mechanisms',
            'Investigate heterogeneous effects'
        ];
    }

    // 格式化输出方法
    formatSearchResults(results) {
        return results.map((paper, index) => 
            `### ${index + 1}. ${paper.title}
**作者**：${paper.authors.join(', ')}  
**期刊**：${paper.journal} (${paper.year})  
**DOI**：${paper.doi}  
**方法**：${paper.methodology}  
**主要发现**：${paper.keyFindings}  
**引用次数**：${paper.citationCount}`
        ).join('\n\n');
    }

    formatAnalysis(analysis) {
        return analysis.map(paper => 
            `**${paper.title}**:
- 研究方法：${paper.researchMethods.primary}
- 理论框架：${paper.theoreticalFramework.baseTheory}
- 主要变量：因变量(${paper.variables.dependent})，自变量(${paper.variables.independent})
- 核心贡献：${paper.contributions[0]}
- 局限性：${paper.limitations[0]}`
        ).join('\n\n');
    }

    // 保存和加载设置
    saveSettings() {
        const apiKey = document.getElementById('api-key').value;
        const model = document.getElementById('model-select').value;
        const saveConversation = document.getElementById('save-conversation').checked;

        if (apiKey) {
            this.apiKey = apiKey;
            localStorage.setItem('economics-ai-api-key', apiKey);
        }

        this.selectedModel = model;
        localStorage.setItem('economics-ai-model', model);
        localStorage.setItem('economics-ai-save-conversation', saveConversation.toString());

        this.closeSettingsModal();
        this.addMessageToUI('assistant', '设置已保存成功！');
    }

    closeSettingsModal() {
        document.getElementById('settings-modal').style.display = 'none';
    }

    closeModal() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.style.display = 'none';
        });
    }

    // 对话历史管理
    saveConversationHistory() {
        const shouldSave = localStorage.getItem('economics-ai-save-conversation') !== 'false';
        if (shouldSave && this.conversationHistory.length > 0) {
            localStorage.setItem('economics-ai-conversation', JSON.stringify(this.conversationHistory));
            localStorage.setItem('economics-ai-context', JSON.stringify({
                currentStep: this.currentStep,
                userResearchTopic: this.userResearchTopic,
                analyzedPapers: this.analyzedPapers,
                generatedDraft: this.generatedDraft
            }));
        }
    }

    loadConversationHistory() {
        const saved = localStorage.getItem('economics-ai-conversation');
        const context = localStorage.getItem('economics-ai-context');

        if (saved) {
            try {
                this.conversationHistory = JSON.parse(saved);
                // 重现对话历史到UI（可选）
            } catch (error) {
                console.error('加载对话历史失败:', error);
            }
        }

        if (context) {
            try {
                const ctx = JSON.parse(context);
                this.currentStep = ctx.currentStep || 'initial';
                this.userResearchTopic = ctx.userResearchTopic || '';
                this.analyzedPapers = ctx.analyzedPapers || [];
                this.generatedDraft = ctx.generatedDraft || null;
            } catch (error) {
                console.error('加载上下文失败:', error);
            }
        }
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    window.economicsAgent = new EconomicsAIAgent();
});