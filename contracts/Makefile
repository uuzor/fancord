.PHONY: build test clean

build:
	cd fan-registry && cargo concordium build --out concordium-out/module.wasm.v1
	cd fan-membership && cargo concordium build --out concordium-out/module.wasm.v1
	cd fan-ticketing && cargo concordium build --out concordium-out/module.wasm.v1
	cd fan-store && cargo concordium build --out concordium-out/module.wasm.v1

test: build
	cd fan-registry && cargo test
	cd fan-membership && cargo test
	cd fan-ticketing && cargo test
	cd fan-store && cargo test

clean:
	cd fan-registry && cargo clean
	cd fan-membership && cargo clean
	cd fan-ticketing && cargo clean
	cd fan-store && cargo clean
