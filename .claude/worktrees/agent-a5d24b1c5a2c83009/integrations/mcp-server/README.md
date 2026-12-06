# integrations/mcp-server (reserved: future)

The MCP server that will expose approved HRMS operations as AI tools. **Not part of the current build plan.**

Rules it must follow when it is built (doc 01 §5, doc 05 §5):

- It is a **separate deployable**. The core HRMS must work without it.
- It calls the public REST API through `@hrms/adapter-rest` with a **user-delegated token**. It has no database access and does not bypass authorization.
- Tenant isolation comes from the token, exactly as for web users.
- Writes (submit, approve or reject leave) need explicit user confirmation and are audited with `channel: MCP`.
- Tool inputs and outputs are validated against the shared contract.
