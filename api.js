// API集成模块 - 学术数据库检索
class AcademicSearchAPI {
    constructor() {
        this.apiEndpoints = {
            crossref: 'https://api.crossref.org/works',
            semanticscholar: 'https://api.semanticscholar.org/graph/v1/paper/search',
            arxiv: 'https://export.arxiv.org/api/query',
            cnki: 'https://kns.cnki.net/kns2/brief/result.aspx', // 需要特殊处理
            googleScholar: null // Google Scholar没有官方API，需要使用代理
        };
        this.journalMappings = this.initializeJournalMappings();
        this.searchCache = new Map();
        this.rateLimiter = new Map();
    }

    // 初始化期刊映射
    initializeJournalMappings() {
        return {
            // 国际顶级期刊
            'American Economic Review': {
                abbrev: 'AER',
                issn: '0002-8282',
                publisher: 'American Economic Association',
                impact: '12.4'
            },
            'Quarterly Journal of Economics': {
                abbrev: 'QJE',
                issn: '0033-5533',
                publisher: 'Oxford University Press',
                impact: '11.2'
            },
            'Journal of Finance': {
                abbrev: 'JF',
                issn: '0022-1082',
                publisher: 'Wiley',
                impact: '10.7'
            },
            'Journal of Financial Economics': {
                abbrev: 'JFE',
                issn: '0304-405X',
                publisher: 'Elsevier',
                impact: '9.8'
            },
            'Econometrica': {
                abbrev: 'ECMA',
                issn: '0012-9682',
                publisher: 'Wiley',
                impact: '8.9'
            },
            // 国内权威期刊
            '经济研究': {
                abbrev: 'JER',
                issn: '0577-9154',
                publisher: '中国社会科学院经济研究所',
                impact: '6.5'
            },
            '管理世界': {
                abbrev: 'MM',
                issn: '1002-5502',
                publisher: '国务院发展研究中心',
                impact: '5.8'
            },
            '经济学季刊': {
                abbrev: 'CEQ',
                issn: '2095-1086',
                publisher: '北京大学出版社',
                impact: '4.9'
            },
            '中国社会科学': {
                abbrev: 'CJS',
                issn: '1002-4921',
                publisher: '中国社会科学杂志社',
                impact: '4.2'
            },
            '中国工业经济': {
                abbrev: 'CIE',
                issn: '1006-480X',
                publisher: '中国社会科学院工业经济研究所',
                impact: '3.8'
            }
        };
    }

    // 主要搜索方法 - 整合多个数据源
    async searchPapers(query, options = {}) {
        const {
            years = 5, // 搜索近N年的论文
            maxResults = 50,
            journals = null, // null表示搜索所有期刊
            fields = ['Economics', 'Finance', 'Business'],
            sortBy = 'relevance'
        } = options;

        console.log(`开始搜索论文: ${query}`);

        // 检查缓存
        const cacheKey = this.generateCacheKey(query, options);
        if (this.searchCache.has(cacheKey)) {
            console.log('从缓存返回结果');
            return this.searchCache.get(cacheKey);
        }

        try {
            // 并行搜索多个数据源
            const searchPromises = [
                this.searchCrossRef(query, options),
                this.searchSemanticScholar(query, options),
                this.searchArXiv(query, options)
                // CNKI搜索需要特殊处理，暂时注释
                // this.searchCNKI(query, options)
            ];

            const results = await Promise.allSettled(searchPromises);
            const mergedResults = this.mergeSearchResults(results, maxResults);

            // 验证论文真实性
            const validatedResults = await this.validatePapers(mergedResults);

            // 缓存结果
            this.searchCache.set(cacheKey, validatedResults);

            console.log(`搜索完成，找到 ${validatedResults.length} 篇论文`);
            return validatedResults;

        } catch (error) {
            console.error('搜索过程中出错:', error);
            throw new Error(`搜索失败: ${error.message}`);
        }
    }

    // CrossRef API搜索
    async searchCrossRef(query, options) {
        try {
            const params = new URLSearchParams({
                query: query,
                rows: 20,
                sort: options.sortBy || 'relevance',
                from: this.calculateFromYear(options.years),
                'filter': 'type:journal-article'
            });

            const response = await fetch(`${this.apiEndpoints.crossref}?${params}`);
            if (!response.ok) {
                throw new Error(`CrossRef API错误: ${response.status}`);
            }

            const data = await response.json();
            return this.processCrossRefResults(data.message.items);

        } catch (error) {
            console.error('CrossRef搜索失败:', error);
            return [];
        }
    }

    // Semantic Scholar API搜索
    async searchSemanticScholar(query, options) {
        try {
            const params = new URLSearchParams({
                query: query,
                limit: 20,
                fields: 'title,authors,abstract,journal,year,citationCount,venue'
            });

            // 添加年份过滤
            const yearFrom = this.calculateFromYear(options.years);
            if (yearFrom) {
                params.append('year', `${yearFrom}-${new Date().getFullYear()}`);
            }

            const response = await fetch(`${this.apiEndpoints.semanticscholar}?${params}`, {
                headers: {
                    'X-API-Key': process.env.SEMANTIC_SCHOLAR_API_KEY || ''
                }
            });

            if (!response.ok) {
                throw new Error(`Semantic Scholar API错误: ${response.status}`);
            }

            const data = await response.json();
            return this.processSemanticScholarResults(data.data);

        } catch (error) {
            console.error('Semantic Scholar搜索失败:', error);
            return [];
        }
    }

    // arXiv API搜索
    async searchArXiv(query, options) {
        try {
            const params = new URLSearchParams({
                search_query: `all:"${query}"`,
                start: 0,
                max_results: 20,
                sortBy: 'relevance',
                sortOrder: 'descending'
            });

            const response = await fetch(`${this.apiEndpoints.arxiv}?${params}`);
            if (!response.ok) {
                throw new Error(`arXiv API错误: ${response.status}`);
            }

            const xmlText = await response.text();
            return this.processArXivResults(xmlText);

        } catch (error) {
            console.error('arXiv搜索失败:', error);
            return [];
        }
    }

    // 处理CrossRef结果
    processCrossRefResults(items) {
        return items.map(item => {
            const journal = item['container-title']?.[0] || 'Unknown Journal';
            const journalInfo = this.journalMappings[journal];

            return {
                title: item.title?.[0] || 'No Title',
                authors: this.extractAuthors(item.author),
                journal: journal,
                year: item.issued?.['date-parts']?.[0]?.[0] || 'Unknown',
                volume: item.volume,
                issue: item.issue,
                pages: item.page,
                doi: item.DOI,
                abstract: item.abstract || 'Abstract not available',
                keywords: [],
                citationCount: item['is-referenced-by-count'] || 0,
                methodology: this.extractMethodologyFromTitle(item.title?.[0]),
                keyFindings: '',
                source: 'crossref',
                journalInfo: journalInfo,
                url: item.URL
            };
        }).filter(paper => this.isValidEconomicsPaper(paper));
    }

    // 处理Semantic Scholar结果
    processSemanticScholarResults(items) {
        return items.map(item => {
            const journal = item.venue || 'Unknown Journal';
            const journalInfo = this.journalMappings[journal];

            return {
                title: item.title,
                authors: this.extractSemanticAuthors(item.authors),
                journal: journal,
                year: item.year || 'Unknown',
                volume: null,
                issue: null,
                pages: null,
                doi: item.doi || '',
                abstract: item.abstract || 'Abstract not available',
                keywords: [],
                citationCount: item.citationCount || 0,
                methodology: this.extractMethodologyFromTitle(item.title),
                keyFindings: '',
                source: 'semanticscholar',
                journalInfo: journalInfo,
                url: item.url || item.paperId
            };
        }).filter(paper => this.isValidEconomicsPaper(paper));
    }

    // 处理arXiv结果
    processArXivResults(xmlText) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
        const entries = xmlDoc.querySelectorAll('entry');

        return Array.from(entries).map(entry => {
            const title = entry.querySelector('title')?.textContent || 'No Title';
            const authors = Array.from(entry.querySelectorAll('author name'))
                .map(author => author.textContent);
            
            const published = entry.querySelector('published')?.textContent || '';
            const year = published ? new Date(published).getFullYear() : 'Unknown';

            return {
                title: title,
                authors: authors,
                journal: 'arXiv Preprint',
                year: year,
                volume: null,
                issue: null,
                pages: entry.querySelector('arxiv:pages')?.textContent || null,
                doi: entry.querySelector('arxiv:doi')?.textContent || '',
                abstract: entry.querySelector('summary')?.textContent || 'Abstract not available',
                keywords: [],
                citationCount: 0, // arXiv不提供引用数
                methodology: this.extractMethodologyFromTitle(title),
                keyFindings: '',
                source: 'arxiv',
                journalInfo: null,
                url: entry.querySelector('id')?.textContent
            };
        }).filter(paper => this.isValidEconomicsPaper(paper));
    }

    // 合并搜索结果
    mergeSearchResults(results, maxResults) {
        const allPapers = results
            .filter(result => result.status === 'fulfilled')
            .flatMap(result => result.value)
            .filter(paper => paper.title !== 'No Title');

        // 去重（基于标题相似性）
        const deduplicatedPapers = this.deduplicatePapers(allPapers);

        // 排序（按引用数和期刊影响因子）
        const sortedPapers = deduplicatedPapers.sort((a, b) => {
            const scoreA = this.calculatePaperScore(a);
            const scoreB = this.calculatePaperScore(b);
            return scoreB - scoreA;
        });

        return sortedPapers.slice(0, maxResults);
    }

    // 论文去重
    deduplicatePapers(papers) {
        const seen = new Set();
        const deduplicated = [];

        for (const paper of papers) {
            const normalizedTitle = this.normalizeTitle(paper.title);
            const key = `${normalizedTitle}-${paper.year}`;
            
            if (!seen.has(key)) {
                seen.add(key);
                deduplicated.push(paper);
            } else {
                // 如果是重复的论文，保留信息更完整的版本
                const existingIndex = deduplicated.findIndex(p => 
                    this.normalizeTitle(p.title) === normalizedTitle && p.year === paper.year
                );
                
                if (existingIndex >= 0 && this.isBetterVersion(paper, deduplicated[existingIndex])) {
                    deduplicated[existingIndex] = paper;
                }
            }
        }

        return deduplicated;
    }

    // 计算论文评分
    calculatePaperScore(paper) {
        let score = paper.citationCount || 0;
        
        // 期刊影响因子加分
        if (paper.journalInfo?.impact) {
            score += parseFloat(paper.journalInfo.impact) * 10;
        }

        // arXiv预print不扣分，但降低优先级
        if (paper.journal === 'arXiv Preprint') {
            score *= 0.5;
        }

        // 新近论文加分
        const yearsSince = new Date().getFullYear() - (parseInt(paper.year) || 0);
        if (yearsSince <= 2) {
            score += 5;
        }

        return score;
    }

    // 验证论文真实性
    async validatePapers(papers) {
        const validatedPapers = [];

        for (const paper of papers) {
            if (await this.validatePaper(paper)) {
                validatedPapers.push(paper);
            }
        }

        return validatedPapers;
    }

    // 验证单篇论文
    async validatePaper(paper) {
        // 基本信息完整性检查
        if (!paper.title || !paper.authors || paper.authors.length === 0) {
            return false;
        }

        // DOI验证（如果有的话）
        if (paper.doi && paper.doi !== '') {
            try {
                const isValidDOI = await this.validateDOI(paper.doi);
                if (!isValidDOI) {
                    console.warn(`无效的DOI: ${paper.doi}`);
                }
            } catch (error) {
                console.warn(`DOI验证失败: ${paper.doi}`, error);
            }
        }

        // 期刊真实性检查
        if (paper.journal && paper.journal !== 'Unknown Journal' && paper.journal !== 'arXiv Preprint') {
            const isJournalValid = this.journalMappings[paper.journal] || 
                                  await this.searchJournalInfo(paper.journal);
            if (!isJournalValid) {
                console.warn(`疑似无效期刊: ${paper.journal}`);
            }
        }

        // 标题合理性检查
        if (!this.isValidTitle(paper.title)) {
            console.warn(`疑似无效标题: ${paper.title}`);
            return false;
        }

        return true;
    }

    // DOI验证
    async validateDOI(doi) {
        try {
            const response = await fetch(`https://doi.org/${doi}`, {
                method: 'HEAD',
                redirect: 'manual'
            });
            return response.status >= 300 && response.status < 400;
        } catch (error) {
            return false;
        }
    }

    // 搜索期刊信息
    async searchJournalInfo(journalName) {
        // 这里可以集成更多的期刊数据库，比如ISSN Portal等
        return true; // 暂时返回true，实际应用中需要真实验证
    }

    // 工具方法
    generateCacheKey(query, options) {
        return `${query}-${JSON.stringify(options)}`;
    }

    calculateFromYear(years) {
        return new Date().getFullYear() - years;
    }

    normalizeTitle(title) {
        return title.toLowerCase()
            .replace(/[^\w\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    extractAuthors(authorArray) {
        if (!Array.isArray(authorArray)) return [];
        return authorArray.map(author => {
            if (typeof author === 'string') return author;
            return `${author.given} ${author.family}`.trim();
        });
    }

    extractSemanticAuthors(authors) {
        if (!Array.isArray(authors)) return [];
        return authors.map(author => author.name || `${author.first} ${author.last}`.trim());
    }

    extractMethodologyFromTitle(title) {
        const methodologyKeywords = [
            'empirical', 'experimental', 'theoretical', 'simulation', 'case study',
            'panel data', 'regression', 'randomized', 'controlled trial', 'survey'
        ];

        const lowerTitle = title.toLowerCase();
        for (const keyword of methodologyKeywords) {
            if (lowerTitle.includes(keyword)) {
                return keyword;
            }
        }

        return 'Quantitative analysis'; // 默认方法
    }

    isValidEconomicsPaper(paper) {
        const economicsKeywords = [
            'economics', 'economic', 'finance', 'financial', 'market', 'trade',
            'investment', 'banking', 'monetary', 'fiscal', 'policy', 'development',
            'growth', 'inflation', 'unemployment', 'exchange', 'currency',
            '经济', '金融', '市场', '贸易', '投资', '银行', '货币', '财政',
            '政策', '发展', '增长', '通胀', '失业', '汇率'
        ];

        const titleText = paper.title.toLowerCase();
        const hasEconomicsKeyword = economicsKeywords.some(keyword => 
            titleText.includes(keyword)
        );

        return hasEconomicsKeyword;
    }

    isValidTitle(title) {
        // 标题长度检查
        if (title.length < 10 || title.length > 300) {
            return false;
        }

        // 排除明显无效的标题
        const invalidPatterns = [
            /^test/,
            /^example/,
            /^placeholder/,
            /no title/i,
            /untitled/i
        ];

        return !invalidPatterns.some(pattern => pattern.test(title));
    }

    isBetterVersion(newPaper, existingPaper) {
        const getScore = (paper) => {
            let score = 0;
            if (paper.doi) score += 10;
            if (paper.abstract && paper.abstract !== 'Abstract not available') score += 5;
            if (paper.citationCount > 0) score += paper.citationCount;
            if (paper.journalInfo) score += 5;
            return score;
        };

        return getScore(newPaper) > getScore(existingPaper);
    }

    // 清除缓存
    clearCache() {
        this.searchCache.clear();
    }

    // 获取缓存统计
    getCacheStats() {
        return {
            size: this.searchCache.size,
            keys: Array.from(this.searchCache.keys())
        };
    }
}

// 导出API类
window.AcademicSearchAPI = AcademicSearchAPI;