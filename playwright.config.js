module.exports = { testDir:'./tests', testIgnore:['**/check-laboratory*.spec.js'], reporter: [['list'], ['./scripts/laboratory-reporter.js']], use:{channel:'chrome',headless:true,launchOptions:{args:['--mute-audio']}}, webServer:{command:'node tests/server.js',port:4178,reuseExistingServer:!process.env.CI}, workers:1 };

