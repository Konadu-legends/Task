# CivicPulse — Community Fault Reporting & Response System

CivicPulse is an advanced university data-structures project: a local community issue reporting dashboard for tracking water, electricity, sanitation, road, internet and other service problems.

## The data structure

The application's ticket register is implemented with a **doubly linked list** in `linked-list.js`.

Each node contains:
- `ticket`: the report data
- `prev`: pointer to the previous node
- `next`: pointer to the next node

The list maintains `head`, `tail`, and `length`.

| Application action | Linked-list operation |
|---|---|
| Create a report | `append()` — insert at tail, O(1) |
| Find a report | `findById()` — traversal, O(n) |
| Delete a report | `remove()` — find O(n), unlink O(1) |
| Newest/oldest view | `toArray("backward")` / `toArray("forward")` |
| Update report status | `update()` — find node then update |

The UI's “Newest first / Oldest first” control traverses the same linked list in opposite directions. This is a practical reason to use a doubly linked list rather than pretending an ordinary array is the data structure.

## Requirements

- Node.js 18 or newer
- No third-party packages are required.

## Run the project

1. Extract the ZIP.
2. Open a terminal in the `CivicPulse` folder.
3. Run:

   ```bash
   npm start
   ```

   Or run `node server.js`.

4. Open `http://localhost:3000` in your browser.

### Android / Termux

Install Node.js in Termux, extract the project, `cd` into the CivicPulse folder, then run:

```bash
pkg update
pkg install nodejs
node server.js
```

Open `http://localhost:3000` in your Android browser.

## Features

- Create community issue reports
- Categories: water, electricity, sanitation, roads, internet and other
- Priority levels: low, medium, high, urgent
- Status workflow: open → in progress → resolved
- Search by ID, title, location, category or description
- Filter by status
- Traverse newest-to-oldest or oldest-to-newest
- Delete a report
- Dashboard statistics
- Persistent JSON storage in `data/tickets.json`
- Responsive interface for desktop and mobile

## API routes

- `GET /api/tickets?direction=backward&q=...&status=All`
- `POST /api/tickets`
- `PATCH /api/tickets/:id`
- `DELETE /api/tickets/:id`

## Important project boundary

This is a working local prototype. It does not connect to a real utility company, dispatch technicians, send SMS, or verify reports. Those can be proposed as future enhancements; do not claim those integrations exist during the presentation.

## Suggested presentation demonstration

1. Start with an empty report register.
2. Add three reports with different categories and priorities.
3. Show the generated ticket IDs.
4. Switch between newest-first and oldest-first to demonstrate backward and forward traversal.
5. Search for one ticket.
6. Change its status from Open to In progress, then Resolved.
7. Delete a report and explain how the list reconnects the previous and next nodes.
8. Stop and restart the server to show that records persist.

## Complexity to explain

- Append: O(1)
- Traversal: O(n)
- Search by ID: O(n)
- Delete by ID: O(n) overall (search dominates; pointer unlink itself is O(1))
- Update by ID: O(n) overall

The JSON file is used for persistence only. The live in-memory ticket register and its core operations use the doubly linked list.

## Deploying the Vercel version

This project includes a Vercel-compatible API in `api/[...path].js`. The root-level
`index.html`, `style.css`, and `app.js` are the static website files served by Vercel.
The original `server.js` remains available for local development.

### 1. Create persistent storage in Supabase

1. Create a project at https://supabase.com.
2. Open **SQL Editor**, create a query, paste the contents of `supabase-setup.sql`, and run it.
3. In **Project Settings -> API**, copy the Project URL and the `service_role` key.
   Keep the service-role key private.

### 2. Deploy to Vercel

1. Push the contents of this project folder to a GitHub repository.
2. In Vercel, choose **Add New -> Project**, import that repository, and deploy.
3. In the Vercel project, open **Settings -> Environment Variables** and add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service_role key
4. Apply the variables to Production (and Preview if desired), save, then redeploy.

The Vercel API rebuilds the in-memory doubly linked list from the database for each
request, performs list operations, and writes changes back to Supabase. The database
is the permanent store; the linked list remains the data structure used by the app.

### Local development

Run `npm start` and open http://localhost:3000. The local server continues to use
`data/tickets.json`; the Vercel API uses Supabase.
