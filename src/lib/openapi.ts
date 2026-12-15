export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "BaatCheet API",
    version: "1.0.0",
    description: "REST API documentation for the BaatCheet real-time chat application.",
  },
  paths: {
    "/api/profile": {
      patch: {
        summary: "Update current user profile",
        tags: ["Profile"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  username: { type: "string" },
                  bio: { type: "string" },
                  avatarUrl: { type: "string", format: "uri" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Profile updated" },
          "401": { description: "Unauthorized" },
          "409": { description: "Username already taken" },
        },
      },
    },
    "/api/upload": {
      post: {
        summary: "Upload avatar image to ImageKit",
        tags: ["Upload"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  file: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Image uploaded, returns URL" },
          "400": { description: "Invalid file" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/users": {
      get: {
        summary: "Search users by name or username",
        tags: ["Users"],
        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string" },
            description: "Search query",
          },
        ],
        responses: {
          "200": { description: "List of matching users" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/conversations": {
      get: {
        summary: "List recent 1-to-1 conversations",
        tags: ["Conversations"],
        responses: {
          "200": { description: "List of conversations with unread counts" },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        summary: "Start or get a 1-to-1 conversation",
        tags: ["Conversations"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["participantId"],
                properties: {
                  participantId: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Existing conversation returned" },
          "201": { description: "Conversation created" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/conversations/{id}/messages": {
      get: {
        summary: "Get message history for a conversation",
        tags: ["Messages"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "List of messages" },
          "401": { description: "Unauthorized" },
        },
      },
    },
  },
};
