process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';
delete process.env.ANTHROPIC_API_KEY; // tests use the rule-based fallback, never a paid API
