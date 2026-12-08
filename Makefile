# CSV Dashboard — try the plugin in a sandboxed Obsidian.
#
#   make demo      build, then open a throw-away copy of the sample CRM vault
#   make dev       like demo, but rebuilds and hot-reloads on every code change
#   make sandbox   a persistent demo vault in .demo-vault/ (your edits survive)
#   make install VAULT=~/path/to/vault   copy the build into a vault of yours
#
# The sandboxed Obsidian has its own settings directory: your installed
# Obsidian, its vault list and your vaults are not touched. The sample vault
# contains made-up data only.

SHELL     := /bin/bash
VERSION   ?= latest
CACHE     := .obsidian-cache
SAMPLE    := test/vaults/sample
SANDBOX   := .demo-vault
PLUGIN_ID := csv-dashboard
LAUNCHER  := npx obsidian-launcher
LAUNCH    := -v $(VERSION) -i $(VERSION) -c $(CACHE) -p .

.DEFAULT_GOAL := help
.PHONY: help deps build demo dev sandbox reset-sandbox install check test e2e clean

help: ## Show this help
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | \
	  awk 'BEGIN {FS = ":.*## "} {printf "  \033[36mmake %-14s\033[0m %s\n", $$1, $$2}'
	@echo ""
	@echo "  Options: VERSION=1.8.4 (Obsidian version, default latest), VAULT=<path> for install"

deps: ## Install npm dependencies (only when node_modules is missing)
	@test -d node_modules || npm ci

build: deps ## Build main.js and styles.css
	npm run build

demo: build ## Open a temporary copy of the sample vault (changes are discarded)
	$(LAUNCHER) launch $(LAUNCH) --copy $(SAMPLE)

dev: deps ## Rebuild on save and hot-reload the plugin in a temporary sample vault
	@npm run build >/dev/null
	@trap 'kill 0' EXIT; \
	  npm run dev & \
	  $(LAUNCHER) watch $(LAUNCH) --copy $(SAMPLE)

sandbox: build ## Open a persistent demo vault in .demo-vault/ (created from the sample)
	@test -d $(SANDBOX) || { cp -R $(SAMPLE) $(SANDBOX) && rm -rf $(SANDBOX)/.obsidian/plugins; \
	  echo "Created $(SANDBOX) from $(SAMPLE)"; }
	$(LAUNCHER) launch $(LAUNCH) $(SANDBOX)

reset-sandbox: ## Delete .demo-vault/ so the next "make sandbox" starts fresh
	rm -rf $(SANDBOX)

install: build ## Copy the build into VAULT=<path> (reload Obsidian afterwards)
	@test -n "$(VAULT)" || { echo "Usage: make install VAULT=~/path/to/vault"; exit 1; }
	@test -d "$(VAULT)/.obsidian" || { echo "$(VAULT) is not an Obsidian vault (no .obsidian folder)"; exit 1; }
	mkdir -p "$(VAULT)/.obsidian/plugins/$(PLUGIN_ID)"
	cp main.js manifest.json styles.css "$(VAULT)/.obsidian/plugins/$(PLUGIN_ID)/"
	@echo "Installed. In Obsidian: Settings → Community plugins → enable CSV Dashboard (or reload)."

check: deps ## Full gate: build, lint, unit tests, formatting, guide links
	npm run build && npm run lint:check && npm test && npm run format:check && npm run docs:check

test: deps ## Unit tests
	npm test

e2e: build ## End-to-end tests in a sandboxed Obsidian
	npm run test:e2e

clean: ## Remove build output and the demo vault
	rm -rf main.js styles.css $(SANDBOX)
