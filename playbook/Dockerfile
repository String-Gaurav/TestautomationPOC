# Runs the playbook tests in Docker, same image as CI.
# Build from the project root:  docker build -f playbook/Dockerfile -t playbook .
# Run:  docker run --rm -e SHOPLAB_RELEASE=v1 -e SHOPLAB_SWITCHES=B01,CX9 -e TESTS=smoke playbook
FROM mcr.microsoft.com/playwright:v1.64.1-noble
WORKDIR /app
COPY poc/shoplab ./poc/shoplab
COPY playbook ./playbook
WORKDIR /app/playbook
RUN npm ci
ENV CI=1 PLAYBOOK_RESULTS_DIR=results SHOPLAB_RELEASE=v1 SHOPLAB_SWITCHES= TESTS=all
CMD ["sh", "-c", "if [ \"$TESTS\" = all ]; then npx playwright test; else npx playwright test \"tests/$TESTS\"; fi"]
