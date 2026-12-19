.PHONY: help install ship

help:
	@echo "Targets:"
	@echo "  make install          Install skills and the design system on this machine"
	@echo "  make ship [MSG=...]   Commit changes, push to remote, and install skills"

install:
	@./scripts/install.sh

ship:
	@MSG="$(MSG)" ./scripts/ship.sh
