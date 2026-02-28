# API Information

## Endpoint: `/notify/sendMessage`

### URL
```
http://<your-server-host>:<port>/notify/sendMessage
```

Replace `<your-server-host>` with your server's hostname or IP address, and `<port>` with the port number your FastAPI application is running on (default is 8000).

### HTTP Method
```
POST
```

### Request Headers
- `Content-Type: application/json`

### Request Body
The request body should be a JSON object with the following structure:

```json
{
  "chat_id": "<chat_id>",
  "text": "<message_text>",
  "parse_mode": "<optional_parse_mode>",
  "disable_web_page_preview": <optional_boolean>,
  "disable_notification": <optional_boolean>
}
```

#### Parameters:
- `chat_id` (string): The unique identifier for the target chat or username of the target channel (required).
- `text` (string): The message text to send (required).
- `parse_mode` (string): Optional. Mode for parsing entities in the message text. Options: `MarkdownV2`, `HTML`, or `None`.
- `disable_web_page_preview` (boolean): Optional. Disables link previews for links in this message.
- `disable_notification` (boolean): Optional. Sends the message silently. Users will receive a notification with no sound.

### Example Request
```bash
curl -X POST \
  http://127.0.0.1:8000/notify/sendMessage \
  -H "Content-Type: application/json" \
  -d '{
    "chat_id": "123456789",
    "text": "Hello, this is a test message!",
    "parse_mode": "MarkdownV2",
    "disable_web_page_preview": true,
    "disable_notification": false
  }'
```

### Response
The response will be a JSON object indicating the success or failure of the operation. Example:

#### Success Response
```json
{
  "status": "success",
  "message_id": 12345
}
```

#### Error Response
```json
{
  "status": "error",
  "error": "Invalid chat_id"
}
```
