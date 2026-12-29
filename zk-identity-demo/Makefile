export PATH := $(HOME)/.foundry/bin:$(PATH)
SOLC := $(wildcard $(HOME)/.solc-select/artifacts/solc-0.8.28/solc-0.8.28)

.PHONY: issuer holder verifier demo sepolia setup
issuer: setup
	@node src/demo.js issuer $(SOLC)
holder verifier:
	@node src/demo.js $@
demo: issuer
sepolia: setup
	@node src/demo.js sepolia $(SOLC)
setup:
	@bash src/setup.sh
