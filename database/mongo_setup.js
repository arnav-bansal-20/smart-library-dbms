/**
 * ============================================================================
 * SMART LIBRARY MANAGEMENT SYSTEM - MONGODB INITIALIZATION SCRIPT
 * Database: smart_library_nosql
 * Collections: book_metadata, reviews_text, search_logs, user_preferences
 * ============================================================================
 */

db = db.getSiblingDB("smart_library_nosql");

// Drop collections if they already exist
db.book_metadata.drop();
db.reviews_text.drop();
db.search_logs.drop();
db.user_preferences.drop();

print(">>> Initializing MongoDB collections and indexes for Smart Library System...");

// ============================================================================
// 1. BOOK_METADATA COLLECTION
// Flexible document schema containing rich synopsis, keywords, tags, 
// and pre-processed text ready for scikit-learn TF-IDF vectorization.
// Key link: _id corresponds directly to MySQL BOOK.book_id
// ============================================================================
db.createCollection("book_metadata");

db.book_metadata.insertMany([
  {
    _id: 1,
    description: "An exceptional, comprehensive guide to distributed systems architectures, storage engines, batch processing, stream processing, replication, and consensus algorithms like Paxos and Raft.",
    tags: ["distributed systems", "databases", "storage", "scalability", "concurrency", "replication", "raft", "paxos"],
    keywords: ["data-intensive", "nosql", "eventual consistency", "acid", "transactions", "partitioning"],
    tfidf_text: "designing data intensive applications distributed systems storage engines batch processing stream processing replication consensus paxos raft nosql acid transactions partitioning",
    avg_sentiment: 0.85
  },
  {
    _id: 2,
    description: "The classic textbook on database systems fundamentals: relational algebra, SQL, normalization, B+ tree indexing, query optimization, ACID concurrency control, and recovery.",
    tags: ["relational databases", "sql", "normalization", "indexing", "concurrency control", "acid"],
    keywords: ["b-tree", "query optimization", "serializability", "transactions", "dbms"],
    tfidf_text: "database system concepts relational algebra sql normalization b+ tree indexing query optimization acid concurrency control recovery transactions storage",
    avg_sentiment: 0.72
  },
  {
    _id: 3,
    description: "Curated collection of seminal papers in database research covering relational storage, column stores, MapReduce, query execution, and modern distributed architectures.",
    tags: ["research papers", "database architecture", "column store", "olap", "oltp"],
    keywords: ["red book", "database internals", "distributed queries"],
    tfidf_text: "readings in database systems red book database architecture research papers column store olap oltp distributed query execution",
    avg_sentiment: 0.65
  },
  {
    _id: 4,
    description: "A deep dive into distributed database internals, B-tree variations, LSM trees, consensus algorithms, distributed transactions, and failure detection.",
    tags: ["database internals", "lsm tree", "b-tree", "distributed databases", "storage engines"],
    keywords: ["storage internals", "wal", "write ahead log", "sstable"],
    tfidf_text: "database internals deep dive distributed systems b-tree lsm tree sstable write ahead log consensus algorithms transactions storage engines",
    avg_sentiment: 0.82
  },
  {
    _id: 5,
    description: "The authoritative introduction to modern artificial intelligence: search algorithms, heuristic search, constraint satisfaction, probabilistic reasoning, machine learning, and natural language processing.",
    tags: ["artificial intelligence", "ai", "search algorithms", "heuristics", "nlp", "probabilistic reasoning"],
    keywords: ["aima", "russell norvig", "agent architecture", "reinforcement learning"],
    tfidf_text: "artificial intelligence a modern approach heuristic search constraint satisfaction probabilistic reasoning machine learning natural language processing nlp aima",
    avg_sentiment: 0.88
  },
  {
    _id: 6,
    description: "Deep learning textbook covering mathematical foundations, deep feedforward networks, convolutional networks (CNN), recurrent neural networks (RNN), autoencoders, and generative models.",
    tags: ["deep learning", "neural networks", "machine learning", "cnn", "rnn", "computer vision"],
    keywords: ["backpropagation", "gradient descent", "goodfellow", "tensors"],
    tfidf_text: "deep learning mathematical foundations feedforward networks convolutional networks cnn recurrent neural networks rnn autoencoders generative adversarial networks backpropagation",
    avg_sentiment: 0.68
  },
  {
    _id: 7,
    description: "A practical guide by Andrew Ng on structuring machine learning projects, prioritizing errors, diagnosing bias and variance, transfer learning, and end-to-end deep learning.",
    tags: ["machine learning", "practical ml", "andrew ng", "bias variance", "ml strategy"],
    keywords: ["error analysis", "train test split", "transfer learning", "ml pipeline"],
    tfidf_text: "machine learning yearning andrew ng structuring machine learning projects bias variance error analysis transfer learning train dev test set evaluation",
    avg_sentiment: 0.90
  },
  {
    _id: 8,
    description: "Foundational pattern recognition textbook with Bayesian statistics, linear regression, classification, kernel methods, mixture models, and variational inference.",
    tags: ["machine learning", "pattern recognition", "bayesian", "statistics", "kernel methods"],
    keywords: ["bishop", "probabilistic models", "gaussian mixtures", "expectation maximization"],
    tfidf_text: "pattern recognition machine learning bayesian statistics linear regression classification kernel methods mixture models variational inference expectation maximization",
    avg_sentiment: 0.74
  },
  {
    _id: 9,
    description: "Comprehensive introduction to reinforcement learning, Markov decision processes (MDP), dynamic programming, Monte Carlo methods, temporal-difference learning, and Q-learning.",
    tags: ["reinforcement learning", "rl", "markov decision processes", "q-learning", "policy gradient"],
    keywords: ["sutton barto", "mdp", "temporal difference", "actor critic"],
    tfidf_text: "reinforcement learning introduction markov decision processes mdp dynamic programming monte carlo temporal difference learning q-learning policy gradients actor critic",
    avg_sentiment: 0.80
  },
  {
    _id: 10,
    description: "Practical hands-on guide to building machine learning and deep learning models using Python, Scikit-Learn, Keras, and TensorFlow with end-to-end coding examples.",
    tags: ["machine learning", "python", "scikit-learn", "tensorflow", "keras", "deep learning"],
    keywords: ["hands-on ml", "data preprocessing", "random forests", "neural networks"],
    tfidf_text: "hands-on machine learning scikit-learn keras tensorflow python neural networks classification regression clustering random forests data pipelines",
    avg_sentiment: 0.86
  },
  {
    _id: 11,
    description: "The definitive reference on data structures and algorithms (CLRS): asymptotic analysis, sorting algorithms, dynamic programming, greedy algorithms, graph algorithms, and NP-completeness.",
    tags: ["algorithms", "data structures", "clrs", "sorting", "graphs", "dynamic programming"],
    keywords: ["big o notation", "shortest paths", "minimum spanning tree", "dijkstra"],
    tfidf_text: "introduction to algorithms clrs asymptotic analysis sorting divide and conquer dynamic programming greedy algorithms graph theory dijkstra minimum spanning tree np-completeness",
    avg_sentiment: 0.79
  },
  {
    _id: 12,
    description: "An elegant, visual, and practical implementation guide to algorithms and data structures in Java, covering fundamental graph processing, search trees, and string algorithms.",
    tags: ["algorithms", "data structures", "java", "graph algorithms", "search trees"],
    keywords: ["sedgewick", "red black tree", "quicksort", "priority queue"],
    tfidf_text: "algorithms data structures java graphs search trees red black trees sorting quicksort priority queues string search",
    avg_sentiment: 0.76
  },
  {
    _id: 13,
    description: "A friendly, beginner-friendly illustrated guide to foundational algorithms: binary search, recursion, hash tables, graph breadth-first search, Dijkstra algorithm, and dynamic programming.",
    tags: ["algorithms", "beginners", "visual guide", "data structures", "grokking"],
    keywords: ["aditya bhargava", "binary search", "bfs", "dijkstra", "easy algorithms"],
    tfidf_text: "grokking algorithms friendly visual beginner guide data structures binary search hash tables breadth first search dijkstra greedy dynamic programming",
    avg_sentiment: 0.92
  },
  {
    _id: 14,
    description: "Competitive programming guidebook detailing fast input/output, bit manipulation, advanced segment trees, fenwick trees, max flow algorithms, and contest problem solving.",
    tags: ["competitive programming", "algorithms", "segment trees", "data structures", "graph flow"],
    keywords: ["codeforces", "icpc", "fenwick tree", "max flow"],
    tfidf_text: "competitive programming tips tricks segment trees fenwick trees max flow bitmask dp graph algorithms contest problem solving",
    avg_sentiment: 0.70
  },
  {
    _id: 15,
    description: "Essential software craftsmanship guide by Uncle Bob Martin: clean naming conventions, single responsibility functions, unit testing, error handling, and refactoring legacy code.",
    tags: ["software engineering", "clean code", "best practices", "refactoring", "unit testing"],
    keywords: ["uncle bob", "craftsmanship", "solid principles", "code smells"],
    tfidf_text: "clean code handbook agile software craftsmanship clean functions naming conventions solid principles refactoring unit testing code smells",
    avg_sentiment: 0.84
  },
  {
    _id: 16,
    description: "Professional standards, ethics, time management, estimation, and communication for software engineers wanting to become respected professionals.",
    tags: ["software engineering", "career", "professionalism", "ethics", "estimation"],
    keywords: ["clean coder", "saying no", "tdd", "time management"],
    tfidf_text: "the clean coder code of conduct professional programmers software engineering estimation time management ethics test driven development tdd",
    avg_sentiment: 0.78
  },
  {
    _id: 17,
    description: "Comprehensive step-by-step framework to crack system design interviews: rate limiters, key-value stores, distributed message queues, URL shortener, YouTube architecture, and web crawlers.",
    tags: ["system design", "distributed systems", "interview prep", "architecture", "scalability"],
    keywords: ["alex xu", "rate limiter", "consistent hashing", "message queue", "cdn"],
    tfidf_text: "system design interview an insider guide volume 1 scalability rate limiter key-value store consistent hashing distributed message queue cdn web crawler",
    avg_sentiment: 0.91
  },
  {
    _id: 18,
    description: "Advanced system design interview guide covering distributed locking, stock exchange architecture, payment gateways, Google Maps routing, digital wallets, and hotel reservation systems.",
    tags: ["system design", "advanced architecture", "payment systems", "distributed lock", "interview"],
    keywords: ["alex xu", "distributed transactions", "high throughput", "digital wallet"],
    tfidf_text: "system design interview volume 2 distributed locking payment systems digital wallet google maps hotel reservation high throughput architecture",
    avg_sentiment: 0.89
  },
  {
    _id: 19,
    description: "Definitive handbook on microservices architecture: service decomposition, API gateways, asynchronous event-driven communication, distributed saga transactions, and container orchestration.",
    tags: ["microservices", "software engineering", "cloud", "api gateway", "distributed architecture"],
    keywords: ["sam newman", "event-driven", "saga pattern", "domain driven design"],
    tfidf_text: "building microservices service decomposition api gateway event-driven asynchronous communication saga pattern distributed transactions domain driven design",
    avg_sentiment: 0.81
  },
  {
    _id: 20,
    description: "A fast-paced business novel illustrating DevOps transformations, IT operations bottlenecks, the Three Ways, and how agile methodologies rescue failing enterprise software projects.",
    tags: ["devops", "software engineering", "agile", "it operations", "culture"],
    keywords: ["phoenix project", "gene kim", "continuous delivery", "lean it"],
    tfidf_text: "the phoenix project devops agile transformation it operations continuous delivery lean software kanban bottleneck resolution",
    avg_sentiment: 0.85
  },
  {
    _id: 21,
    description: "Standard networking reference covering physical layer encoding, data link framing, sliding window protocols, IP addressing, TCP congestion control, BGP routing, and network security.",
    tags: ["networking", "tcp ip", "routing", "protocols", "network security"],
    keywords: ["tanenbaum", "osi model", "ethernet", "bgp", "dns"],
    tfidf_text: "computer networks tanenbaum osi model physical data link ethernet ip addressing tcp congestion control routing bgp dns protocols security",
    avg_sentiment: 0.77
  },
  {
    _id: 22,
    description: "Modern top-down approach to networking starting from HTTP, DNS, and application layer protocols down through transport (TCP/UDP), network (IP), and link layer technologies.",
    tags: ["networking", "top-down", "internet protocols", "http", "tcp"],
    keywords: ["kurose ross", "application layer", "wireshark", "udp", "routing algorithms"],
    tfidf_text: "computer networking top down approach application layer http dns transport layer tcp udp network layer ip routing algorithms wireshark labs",
    avg_sentiment: 0.83
  },
  {
    _id: 23,
    description: "Seminal reference on modern cryptography: symmetric ciphers (AES, DES), public-key cryptography (RSA, Diffie-Hellman, ECC), hash functions (SHA-256), and secure communication protocols.",
    tags: ["cryptography", "security", "encryption", "rsa", "aes", "hashing"],
    keywords: ["bruce schneier", "ciphers", "digital signatures", "pki"],
    tfidf_text: "applied cryptography symmetric ciphers aes des public key cryptography rsa diffie hellman elliptic curves hash functions sha digital signatures pki",
    avg_sentiment: 0.80
  },
  {
    _id: 24,
    description: "Hands-on guide to reverse engineering malicious Windows executables, x86 assembly analysis, dynamic debugging with x64dbg/IDA Pro, unpackers, and kernel rootkits.",
    tags: ["cybersecurity", "malware analysis", "reverse engineering", "assembly", "security"],
    keywords: ["ida pro", "disassembly", "rootkits", "dynamic analysis", "sandboxing"],
    tfidf_text: "practical malware analysis reverse engineering x86 assembly dynamic debugging ida pro rootkits sandboxing malware detection cybersecurity",
    avg_sentiment: 0.87
  },
  {
    _id: 25,
    description: "The classic operating systems dinosaur book covering process management, CPU scheduling, threads, mutual exclusion, deadlock avoidance, virtual memory paging, and file system design.",
    tags: ["operating systems", "concurrency", "virtual memory", "scheduling", "deadlock"],
    keywords: ["silberschatz", "processes", "threads", "paging", "semaphores"],
    tfidf_text: "operating system concepts processes threads cpu scheduling semaphores mutex deadlock avoidance virtual memory paging file systems protection",
    avg_sentiment: 0.75
  },
  {
    _id: 26,
    description: "Tanenbaum's modern OS text featuring in-depth studies of Linux and Windows internals, multiprocessor scheduling, virtualization hypervisors, and security threats.",
    tags: ["operating systems", "kernel", "virtualization", "linux", "concurrency"],
    keywords: ["tanenbaum", "hypervisors", "file system", "ipc", "multiprocessing"],
    tfidf_text: "modern operating systems tanenbaum linux windows internals virtualization hypervisors multiprocessor scheduling inter-process communication ipc security",
    avg_sentiment: 0.79
  },
  {
    _id: 27,
    description: "A free, modern, and engaging operating systems book structured around the three pillars of virtualization, concurrency, and persistence, with code-level homework projects.",
    tags: ["operating systems", "ostep", "concurrency", "virtualization", "persistence"],
    keywords: ["remzi", "easy pieces", "threads", "file systems", "systems programming"],
    tfidf_text: "operating systems three easy pieces ostep virtualization concurrency persistence threads locks condition variables file systems crash consistency",
    avg_sentiment: 0.94
  },
  {
    _id: 28,
    description: "In-depth guide to Linux kernel architecture: process management, CFS scheduler, kernel synchronization, interrupts and interrupt handlers, memory allocation, and VFS.",
    tags: ["linux", "kernel", "systems programming", "operating systems", "c programming"],
    keywords: ["robert love", "cfs scheduler", "slab allocator", "vfs", "device drivers"],
    tfidf_text: "linux kernel development process scheduling cfs scheduler kernel synchronization interrupts memory management slab allocator virtual filesystem vfs",
    avg_sentiment: 0.88
  },
  {
    _id: 29,
    description: "A practical guide to reusable architectural patterns for containerized distributed applications on Kubernetes: sidecars, ambassadors, adapters, batch work queues, and scatter-gather.",
    tags: ["distributed systems", "cloud", "kubernetes", "containers", "software architecture"],
    keywords: ["brendan burns", "sidecar pattern", "ambassador", "scatter gather", "microservices"],
    tfidf_text: "designing distributed systems patterns containerized applications sidecar adapter ambassador batch processing work queue scatter gather kubernetes",
    avg_sentiment: 0.82
  },
  {
    _id: 30,
    description: "Architectural blueprint for building resilient, elastic, and maintainable cloud systems with circuit breakers, auto-scaling, twelve-factor principles, and zero-downtime deployment.",
    tags: ["cloud native", "devops", "cloud computing", "resilience", "microservices"],
    keywords: ["twelve-factor", "circuit breaker", "eventual consistency", "microservices"],
    tfidf_text: "cloud native patterns resilient elastic software architecture circuit breaker auto scaling twelve-factor application deployment microservices",
    avg_sentiment: 0.79
  },
  {
    _id: 31,
    description: "The definitive guide to manipulating, processing, cleaning, and crunching datasets in Python using Pandas, NumPy, IPython, and Jupyter notebooks by the creator of Pandas.",
    tags: ["data science", "python", "pandas", "numpy", "data analysis"],
    keywords: ["wes mckinney", "data wrangling", "data cleaning", "time series"],
    tfidf_text: "python for data analysis pandas numpy ipython jupyter data wrangling data manipulation cleaning visualization time series data science",
    avg_sentiment: 0.89
  },
  {
    _id: 32,
    description: "A solid mathematical foundation for machine learning covering linear algebra, analytic geometry, matrix decompositions, vector calculus, probability distributions, and continuous optimization.",
    tags: ["mathematics", "machine learning", "linear algebra", "calculus", "probability"],
    keywords: ["svd", "eigenvalues", "pca", "gradient descent", "math for ml"],
    tfidf_text: "mathematics for machine learning linear algebra analytic geometry matrix decomposition svd vector calculus probability continuous optimization pca",
    avg_sentiment: 0.83
  },
  {
    _id: 33,
    description: "Foundational software architecture book on domain-driven design, ubiquitous language, bounded contexts, aggregates, entities, value objects, and strategic design.",
    tags: ["domain driven design", "software architecture", "ddd", "bounded context", "modeling"],
    keywords: ["eric evans", "ubiquitous language", "aggregates", "domain model", "software design"],
    tfidf_text: "domain driven design tackling complexity in the heart of software eric evans ddd ubiquitous language bounded contexts aggregates entities value objects software architecture",
    avg_sentiment: 0.8750
  },
  {
    _id: 34,
    description: "Practical guide to deploying and managing containerized applications with Kubernetes containers, pods, deployments, services, ingress, and cluster operations.",
    tags: ["kubernetes", "containers", "cloud native", "devops", "orchestration"],
    keywords: ["kelsey hightower", "kubernetes containers", "pods", "deployments", "docker"],
    tfidf_text: "kubernetes up and running kubernetes containers container orchestration pods deployments services ingress docker cloud native devops",
    avg_sentiment: 0.8910
  },
  {
    _id: 35,
    description: "Step-by-step guide to building a large language model from scratch in PyTorch: tokenization, self-attention, GPT transformer blocks, pretraining, and instruction fine-tuning.",
    tags: ["large language model", "llm", "transformers", "pytorch", "deep learning"],
    keywords: ["sebastian raschka", "large language model from scratch", "attention", "gpt", "fine-tuning"],
    tfidf_text: "build a large language model from scratch llm transformers gpt attention mechanism tokenization pretraining fine tuning pytorch deep learning",
    avg_sentiment: 0.9020
  },
  {
    _id: 36,
    description: "Deep dive into SQL indexing and query optimization across MySQL and PostgreSQL: B-tree internals, composite indexes, execution plans, join algorithms, and pagination.",
    tags: ["sql", "database performance", "indexing", "query optimization", "mysql"],
    keywords: ["markus winand", "b-tree index", "execution plan", "explain", "sql tuning"],
    tfidf_text: "sql performance explained indexing query optimization b-tree composite index execution plan explain join algorithms sql tuning mysql",
    avg_sentiment: 0.7650
  },
  {
    _id: 37,
    description: "Practical engineering guide to secure software design: threat modeling, authentication, input validation, cryptography integration, and preventing common vulnerabilities.",
    tags: ["software security", "secure design", "threat modeling", "appsec", "cybersecurity"],
    keywords: ["secure software design", "threat modeling", "owasp", "authentication", "security"],
    tfidf_text: "designing secure software secure software design threat modeling authentication authorization input validation owasp cryptography security engineering",
    avg_sentiment: 0.7840
  },
  {
    _id: 38,
    description: "Hands-on guide to building ETL data pipelines, data lakes, batch and streaming workflows, and automated data quality checks with Python.",
    tags: ["data engineering", "python", "etl", "data pipelines", "analytics"],
    keywords: ["etl pipelines", "apache airflow", "data warehouse", "streaming", "python"],
    tfidf_text: "data engineering with python etl pipelines data warehouse data lakes batch streaming workflows airflow data quality analytics",
    avg_sentiment: 0.7420
  }
]);

// Indexes for book_metadata:
// 1. Full-text search index on description, tags, keywords, and tfidf_text
db.book_metadata.createIndex(
  {
    tfidf_text: "text",
    description: "text",
    tags: "text",
    keywords: "text"
  },
  {
    name: "idx_book_metadata_text",
    weights: {
      tags: 10,
      keywords: 8,
      tfidf_text: 5,
      description: 3
    }
  }
);
db.book_metadata.createIndex({ tags: 1 }, { name: "idx_book_tags" });
db.book_metadata.createIndex({ avg_sentiment: -1 }, { name: "idx_book_avg_sentiment" });

// ============================================================================
// 2. REVIEWS_TEXT COLLECTION
// Stores full-text review comments, VADER sentiment scores (-1.0 to 1.0),
// and sentiment labels (positive, neutral, negative).
// Logically linked to MySQL MEMBER(member_id) and BOOK(book_id).
// ============================================================================
db.createCollection("reviews_text");

db.reviews_text.insertMany([
  {
    member_id: 4,
    book_id: 1,
    review_text: "An absolute masterpiece on distributed systems. The explanations of consensus algorithms and storage engines are unmatched. Truly a must-read for any software engineer!",
    sentiment_score: 0.9153,
    sentiment_label: "positive",
    created_at: new Date("2026-09-15T10:30:00Z")
  },
  {
    member_id: 5,
    book_id: 5,
    review_text: "Very comprehensive and clear introduction to AI. The chapters on search and logic are brilliantly explained, although some math sections require slow reading.",
    sentiment_score: 0.7717,
    sentiment_label: "positive",
    created_at: new Date("2026-09-20T14:15:00Z")
  },
  {
    member_id: 6,
    book_id: 11,
    review_text: "CLRS is the bible of algorithms. The pseudocode is rigorous and clear. It can be quite dense for beginners, but the breadth is phenomenal.",
    sentiment_score: 0.6124,
    sentiment_label: "positive",
    created_at: new Date("2026-09-25T09:00:00Z")
  },
  {
    member_id: 7,
    book_id: 2,
    review_text: "Great classical textbook for DBMS fundamentals. Covers relational models, SQL, and indexing thoroughly. A bit dry in style, but very informative.",
    sentiment_score: 0.6249,
    sentiment_label: "positive",
    created_at: new Date("2026-09-21T11:45:00Z")
  },
  {
    member_id: 8,
    book_id: 15,
    review_text: "Clean Code changed the way I write software forever. Meaningful variable names and small functions are practical advice that immediately improves code quality.",
    sentiment_score: 0.8519,
    sentiment_label: "positive",
    created_at: new Date("2026-10-02T16:20:00Z")
  },
  {
    member_id: 9,
    book_id: 17,
    review_text: "The best preparation guide for system design interviews! The diagrams are super clean and easy to grasp. Highly recommend Volume 1 and Volume 2.",
    sentiment_score: 0.8934,
    sentiment_label: "positive",
    created_at: new Date("2026-10-15T12:00:00Z")
  },
  {
    member_id: 10,
    book_id: 10,
    review_text: "Fantastic hands-on tutorial with working Scikit-Learn and TensorFlow code snippets. Practical end-to-end projects build real intuition.",
    sentiment_score: 0.7579,
    sentiment_label: "positive",
    created_at: new Date("2026-10-20T18:30:00Z")
  },
  {
    member_id: 11,
    book_id: 6,
    review_text: "The theoretical math is very rigorous, but it lacks hands-on code examples. It is good as a reference book rather than a practical guide.",
    sentiment_score: 0.2023,
    sentiment_label: "neutral",
    created_at: new Date("2026-11-01T15:10:00Z")
  },
  {
    member_id: 12,
    book_id: 13,
    review_text: "Loved the visual illustrations! Algorithms that felt confusing in college suddenly clicked within an hour. Excellent for visual learners.",
    sentiment_score: 0.8979,
    sentiment_label: "positive",
    created_at: new Date("2026-11-10T17:05:00Z")
  },
  {
    member_id: 4,
    book_id: 4,
    review_text: "Database Internals provides the missing link between high-level database concepts and low-level storage engines like B-trees and LSM trees. Outstanding read.",
    sentiment_score: 0.8316,
    sentiment_label: "positive",
    created_at: new Date("2026-11-12T13:40:00Z")
  },
  {
    member_id: 5,
    book_id: 1,
    review_text: "Easily the best engineering book I have read in college. Clear, insightful, and practical for real distributed systems.",
    sentiment_score: 0.8750,
    sentiment_label: "positive",
    created_at: new Date("2026-11-13T10:15:00Z")
  },
  {
    member_id: 6,
    book_id: 3,
    review_text: "Too dense and outdated in several chapters. Hard to follow without prior graduate-level systems background.",
    sentiment_score: -0.4215,
    sentiment_label: "negative",
    created_at: new Date("2026-11-14T11:30:00Z")
  },
  {
    member_id: 7,
    book_id: 8,
    review_text: "Very dry and overly mathematical; confusing notation makes it difficult for beginners to self-study.",
    sentiment_score: -0.6124,
    sentiment_label: "negative",
    created_at: new Date("2026-11-15T14:20:00Z")
  },
  {
    member_id: 8,
    book_id: 14,
    review_text: "Terrible pacing for newcomers and lacks clear explanations for the harder graph problems. Frustrating experience.",
    sentiment_score: -0.7430,
    sentiment_label: "negative",
    created_at: new Date("2026-11-16T09:50:00Z")
  },
  {
    member_id: 9,
    book_id: 21,
    review_text: "Covers the OSI model and TCP/IP layers in standard textbook fashion. Nothing particularly exciting, just standard syllabus material.",
    sentiment_score: 0.0120,
    sentiment_label: "neutral",
    created_at: new Date("2026-11-17T16:05:00Z")
  },
  {
    member_id: 10,
    book_id: 25,
    review_text: "Solid coverage of scheduling, deadlocks, and virtual memory. The diagrams help clarify OS concepts well.",
    sentiment_score: 0.6808,
    sentiment_label: "positive",
    created_at: new Date("2026-11-18T12:40:00Z")
  },
  {
    member_id: 11,
    book_id: 27,
    review_text: "OSTEP is phenomenal! Virtualization and concurrency finally make sense thanks to the witty writing and C code examples.",
    sentiment_score: 0.8910,
    sentiment_label: "positive",
    created_at: new Date("2026-11-19T18:00:00Z")
  },
  {
    member_id: 12,
    book_id: 23,
    review_text: "Outdated C code examples and poor organization. Hard to recommend when modern cryptography references exist.",
    sentiment_score: -0.5859,
    sentiment_label: "negative",
    created_at: new Date("2026-11-20T15:25:00Z")
  },
  {
    member_id: 4,
    book_id: 31,
    review_text: "Awesome practical reference for Pandas and NumPy! Every data science student should keep this book handy.",
    sentiment_score: 0.8481,
    sentiment_label: "positive",
    created_at: new Date("2026-11-21T11:10:00Z")
  },
  {
    member_id: 5,
    book_id: 32,
    review_text: "Covers linear algebra, PCA, and vector calculus at a steady academic pace. Useful as a syllabus companion.",
    sentiment_score: 0.0350,
    sentiment_label: "neutral",
    created_at: new Date("2026-11-22T13:00:00Z")
  },
  {
    member_id: 6,
    book_id: 16,
    review_text: "Felt repetitive and preachy in several chapters. Not as helpful as Clean Code and a bit boring in the middle.",
    sentiment_score: -0.4939,
    sentiment_label: "negative",
    created_at: new Date("2026-11-23T17:45:00Z")
  },
  {
    member_id: 7,
    book_id: 19,
    review_text: "Very helpful guide to decomposing monoliths, API gateways, and saga patterns in modern cloud services.",
    sentiment_score: 0.7269,
    sentiment_label: "positive",
    created_at: new Date("2026-11-24T19:15:00Z")
  },
  {
    member_id: 13,
    book_id: 33,
    review_text: "Domain-Driven Design transformed how our team models complex business rules. Bounded contexts and ubiquitous language are timeless.",
    sentiment_score: 0.8750,
    sentiment_label: "positive",
    created_at: new Date("2026-11-24T20:00:00Z")
  },
  {
    member_id: 14,
    book_id: 34,
    review_text: "Clear, practical walkthrough of Kubernetes containers, pods, and deployments. Great hands-on reference for cloud labs.",
    sentiment_score: 0.8910,
    sentiment_label: "positive",
    created_at: new Date("2026-11-25T10:30:00Z")
  },
  {
    member_id: 15,
    book_id: 35,
    review_text: "Incredible step-by-step explanation of building a large language model from scratch. Implementing attention in PyTorch finally clicked!",
    sentiment_score: 0.9020,
    sentiment_label: "positive",
    created_at: new Date("2026-11-25T15:45:00Z")
  },
  {
    member_id: 16,
    book_id: 36,
    review_text: "Concise and eye-opening guide to SQL indexing and query execution plans. Immediately improved our slow database queries.",
    sentiment_score: 0.7650,
    sentiment_label: "positive",
    created_at: new Date("2026-11-26T09:15:00Z")
  },
  {
    member_id: 4,
    book_id: 37,
    review_text: "Very practical coverage of threat modeling and secure software design patterns without overwhelming jargon.",
    sentiment_score: 0.7840,
    sentiment_label: "positive",
    created_at: new Date("2026-11-26T12:20:00Z")
  },
  {
    member_id: 13,
    book_id: 38,
    review_text: "Solid introduction to Python ETL pipelines and data engineering workflows with realistic examples.",
    sentiment_score: 0.7420,
    sentiment_label: "positive",
    created_at: new Date("2026-11-26T16:40:00Z")
  }
]);

// Indexes for reviews_text
db.reviews_text.createIndex({ book_id: 1, created_at: -1 }, { name: "idx_reviews_book_date" });
db.reviews_text.createIndex({ member_id: 1 }, { name: "idx_reviews_member" });
db.reviews_text.createIndex({ sentiment_label: 1 }, { name: "idx_reviews_sentiment_label" });

// ============================================================================
// 3. SEARCH_LOGS COLLECTION
// High-frequency append-only document collection capturing user query strings,
// extracted NLP tokens, and returned book IDs.
// Powers the "Trending Searches" analytics dashboard.
// ============================================================================
db.createCollection("search_logs");

db.search_logs.insertMany([
  {
    member_id: 4,
    query_text: "beginner books on machine learning",
    keywords: ["beginner", "books", "machine", "learning"],
    results_returned: [10, 7, 5, 8],
    searched_at: new Date("2026-11-15T09:12:00Z")
  },
  {
    member_id: 5,
    query_text: "distributed systems consensus algorithms",
    keywords: ["distributed", "systems", "consensus", "algorithms"],
    results_returned: [1, 4, 17, 29],
    searched_at: new Date("2026-11-16T11:24:00Z")
  },
  {
    member_id: 6,
    query_text: "algorithms data structures graph search",
    keywords: ["algorithms", "data", "structures", "graph", "search"],
    results_returned: [11, 13, 12, 14],
    searched_at: new Date("2026-11-17T14:05:00Z")
  },
  {
    member_id: 7,
    query_text: "operating systems virtual memory paging",
    keywords: ["operating", "systems", "virtual", "memory", "paging"],
    results_returned: [25, 27, 26, 28],
    searched_at: new Date("2026-11-18T16:40:00Z")
  },
  {
    member_id: 8,
    query_text: "system design interview scalability",
    keywords: ["system", "design", "interview", "scalability"],
    results_returned: [17, 18, 19, 1],
    searched_at: new Date("2026-11-19T10:15:00Z")
  },
  {
    member_id: 9,
    query_text: "computer networks tcp ip protocols",
    keywords: ["computer", "networks", "tcp", "ip", "protocols"],
    results_returned: [21, 22, 23],
    searched_at: new Date("2026-11-20T13:50:00Z")
  },
  {
    member_id: 10,
    query_text: "clean code agile craftsmanship",
    keywords: ["clean", "code", "agile", "craftsmanship"],
    results_returned: [15, 16, 20],
    searched_at: new Date("2026-11-21T08:30:00Z")
  },
  {
    member_id: 11,
    query_text: "python data analysis pandas",
    keywords: ["python", "data", "analysis", "pandas"],
    results_returned: [31, 10, 32],
    searched_at: new Date("2026-11-21T18:10:00Z")
  },
  {
    member_id: 12,
    query_text: "deep learning neural networks backpropagation",
    keywords: ["deep", "learning", "neural", "networks", "backpropagation"],
    results_returned: [6, 10, 8, 32],
    searched_at: new Date("2026-11-22T09:45:00Z")
  },
  {
    member_id: 4,
    query_text: "database internals b-tree lsm tree",
    keywords: ["database", "internals", "b-tree", "lsm", "tree"],
    results_returned: [4, 1, 2, 3],
    searched_at: new Date("2026-11-22T14:20:00Z")
  },
  {
    member_id: 5,
    query_text: "reinforcement learning markov decision processes",
    keywords: ["reinforcement", "learning", "markov", "decision"],
    results_returned: [9, 5, 10],
    searched_at: new Date("2026-11-22T17:05:00Z")
  },
  {
    member_id: 6,
    query_text: "microservices api gateway distributed architecture",
    keywords: ["microservices", "api", "gateway", "distributed"],
    results_returned: [19, 29, 30, 1],
    searched_at: new Date("2026-11-23T09:30:00Z")
  },
  {
    member_id: 7,
    query_text: "sql normalization acid transactions relational database",
    keywords: ["sql", "normalization", "acid", "transactions", "database"],
    results_returned: [2, 1, 4],
    searched_at: new Date("2026-11-23T12:15:00Z")
  },
  {
    member_id: 8,
    query_text: "cryptography rsa aes security protocols",
    keywords: ["cryptography", "rsa", "aes", "security"],
    results_returned: [23, 24, 21],
    searched_at: new Date("2026-11-23T16:40:00Z")
  },
  {
    member_id: 9,
    query_text: "linux kernel scheduler concurrency threads",
    keywords: ["linux", "kernel", "scheduler", "concurrency", "threads"],
    results_returned: [28, 27, 25, 26],
    searched_at: new Date("2026-11-24T10:10:00Z")
  },
  {
    member_id: 10,
    query_text: "linear algebra calculus mathematics machine learning",
    keywords: ["linear", "algebra", "calculus", "mathematics", "machine", "learning"],
    results_returned: [32, 8, 10],
    searched_at: new Date("2026-11-24T14:55:00Z")
  },
  {
    member_id: 11,
    query_text: "kubernetes containers cloud native patterns",
    keywords: ["kubernetes", "containers", "cloud", "patterns"],
    results_returned: [29, 30, 19],
    searched_at: new Date("2026-11-25T08:45:00Z")
  },
  {
    member_id: 12,
    query_text: "grokking visual guide algorithms for beginners",
    keywords: ["grokking", "visual", "algorithms", "beginners"],
    results_returned: [13, 12, 11],
    searched_at: new Date("2026-11-25T11:20:00Z")
  }
]);

// Indexes for search_logs
db.search_logs.createIndex({ searched_at: -1 }, { name: "idx_search_logs_timestamp" });
db.search_logs.createIndex({ keywords: 1 }, { name: "idx_search_logs_keywords" });
db.search_logs.createIndex({ member_id: 1 }, { name: "idx_search_logs_member" });

// ============================================================================
// 4. USER_PREFERENCES COLLECTION
// Nested, semi-structured profile with user's favorite categories, clickstream,
// and reading history. Keyed by member_id (_id = member_id).
// Used by Phase 5 recommendation engine.
// ============================================================================
db.createCollection("user_preferences");

db.user_preferences.insertMany([
  {
    _id: 4, // Aarav Sharma
    favorite_categories: ["Database Systems", "Computer Science & AI"],
    recently_viewed: [1, 4, 7, 10],
    reading_history: [1, 4, 6],
    last_updated: new Date("2026-11-22T14:30:00Z")
  },
  {
    _id: 5, // Diya Patel
    favorite_categories: ["Computer Science & AI", "Data Science & Mathematics"],
    recently_viewed: [5, 6, 7, 32],
    reading_history: [5, 1],
    last_updated: new Date("2026-11-21T19:00:00Z")
  },
  {
    _id: 6, // Rohan Verma
    favorite_categories: ["Algorithms & Data Structures", "Software Engineering"],
    recently_viewed: [11, 13, 15, 17],
    reading_history: [11, 4],
    last_updated: new Date("2026-11-20T17:15:00Z")
  },
  {
    _id: 7, // Ananya Iyer
    favorite_categories: ["Database Systems", "Software Engineering"],
    recently_viewed: [2, 1, 19],
    reading_history: [2, 5],
    last_updated: new Date("2026-11-19T11:50:00Z")
  },
  {
    _id: 8, // Kabir Mehta
    favorite_categories: ["Software Engineering", "Web Development & Cloud"],
    recently_viewed: [15, 16, 17, 29],
    reading_history: [15, 17],
    last_updated: new Date("2026-11-21T12:00:00Z")
  },
  {
    _id: 9, // Ishaan Gupta
    favorite_categories: ["Computer Networks & Security", "Algorithms & Data Structures"],
    recently_viewed: [21, 23, 24, 11],
    reading_history: [11, 21],
    last_updated: new Date("2026-11-22T10:00:00Z")
  },
  {
    _id: 10, // Meera Nair
    favorite_categories: ["Operating Systems", "Software Engineering"],
    recently_viewed: [25, 27, 20],
    reading_history: [20, 25],
    last_updated: new Date("2026-11-22T11:15:00Z")
  },
  {
    _id: 11, // Siddharth Rao
    favorite_categories: ["Computer Science & AI", "Data Science & Mathematics"],
    recently_viewed: [6, 10, 31, 32],
    reading_history: [6, 31],
    last_updated: new Date("2026-11-22T15:45:00Z")
  },
  {
    _id: 12, // Pooja Reddy
    favorite_categories: ["Algorithms & Data Structures", "Computer Science & AI"],
    recently_viewed: [13, 14, 10],
    reading_history: [10],
    last_updated: new Date("2026-11-22T16:00:00Z")
  },
  {
    _id: 13, // Neha Kulkarni
    favorite_categories: ["Software Engineering", "Data Science & Mathematics"],
    recently_viewed: [33, 38, 19],
    reading_history: [33, 19, 34],
    last_updated: new Date("2026-11-26T16:40:00Z")
  },
  {
    _id: 14, // Vikram Joshi
    favorite_categories: ["Web Development & Cloud", "Computer Networks & Security"],
    recently_viewed: [34, 30, 19, 24],
    reading_history: [34, 30, 19, 24],
    last_updated: new Date("2026-11-25T10:30:00Z")
  },
  {
    _id: 15, // Tanvi Desai
    favorite_categories: ["Computer Science & AI", "Algorithms & Data Structures"],
    recently_viewed: [35, 30, 19, 12],
    reading_history: [35, 30, 19, 12],
    last_updated: new Date("2026-11-25T15:45:00Z")
  },
  {
    _id: 16, // Aditya Malhotra
    favorite_categories: ["Database Systems", "Operating Systems"],
    recently_viewed: [36, 24, 26, 33],
    reading_history: [24, 26, 33],
    last_updated: new Date("2026-11-26T09:15:00Z")
  }
]);

// Indexes for user_preferences
db.user_preferences.createIndex({ favorite_categories: 1 }, { name: "idx_user_pref_categories" });
db.user_preferences.createIndex({ last_updated: -1 }, { name: "idx_user_pref_updated" });

// ============================================================================
// 5. AUDIT_LOGS, NOTIFICATION_LOGS, REVOKED_TOKENS (Security & Reservations)
// ============================================================================
db.audit_logs.drop();
db.notification_logs.drop();
db.revoked_tokens.drop();

db.createCollection("audit_logs");
db.audit_logs.createIndex({ timestamp: -1 }, { name: "idx_audit_timestamp" });
db.audit_logs.createIndex({ action: 1 }, { name: "idx_audit_action" });

db.createCollection("notification_logs");
db.notification_logs.createIndex({ member_id: 1, created_at: -1 }, { name: "idx_notif_member_date" });

db.createCollection("revoked_tokens");
db.revoked_tokens.createIndex({ jti: 1 }, { unique: true, name: "idx_revoked_jti" });

print(">>> MongoDB initialization completed successfully! Collections, indexes, and full seed data created.");
