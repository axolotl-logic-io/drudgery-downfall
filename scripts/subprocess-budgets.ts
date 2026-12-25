const SCHEMA_CHECK_BUDGET = { name: "schema lint", timeout: 60_000 };

const PROCESS_INFO_BUDGET = {
  name: "development server identity",
  timeout: 10_000,
};

export { PROCESS_INFO_BUDGET, SCHEMA_CHECK_BUDGET };
