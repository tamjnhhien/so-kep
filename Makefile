# CI chỉ gọi bốn lệnh này. Bên trong dùng ngôn ngữ gì là tùy trang.
# Lõi Java ở core/: Maven chạy JUnit cho core/ledger rồi TeaVM dịch core/js thành core/js/target/js/core.js.
CORE_JS := core/js/target/js/core.js
.PHONY: setup check build clean
setup:   ## cài thư viện
	mvn -B -q -f core/pom.xml -DskipTests package
check:   ## lint và test
	mvn -B -f core/pom.xml package
	node --test "core/**/*.test.mjs"
build: clean  ## xuất trang tĩnh vào dist/
	mkdir -p dist && cp -R web/. dist/
	mvn -B -q -f core/pom.xml -DskipTests package
	cp $(CORE_JS) dist/core.js
clean:
	rm -rf dist
