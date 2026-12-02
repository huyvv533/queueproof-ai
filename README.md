# QueueProof AI

Route an incoming support ticket using your team's resolved cases. Each suggestion shows the historical ticket that supports it. Tickets with weak or competing evidence go to **Manual review**.

**[Open the live demo](https://huyvv533.github.io/queueproof-ai/)** · [Download the sample history](examples/history.csv)

## Try it

Open the demo and select **Refund**, **Login** or **Unfamiliar**. Edit the message and select **Check routing**. To work offline, download the repository ZIP, extract it and open `index.html` in a modern browser. The app has no build step, account, API key or network dependency.

## Use your own queues

Import a UTF-8 CSV up to 2 MiB. Include a unique ticket ID, the final queue and the original request for each resolved ticket. The parser supports quoted fields, multiline text and extra columns. Supply examples from at least two queues.

```csv
id,queue,text
B-101,Billing,Refund a duplicate charge on my invoice
A-201,Account access,Password reset link expired before I could sign in
```

Import replaces the demo data in memory. An invalid import leaves the current history active. Reload to clear imported data. The application sends no ticket text over the network and writes no browser storage.

## How a decision is made

A nearest-neighbor classifier fits TF-IDF weights to the imported history and compares the new ticket to resolved cases by cosine similarity. Each queue gets the score of its closest case. The interface shows up to two matching queues along with their evidence.

A suggestion requires a score of at least 0.24 and a lead of at least 0.10 over the next queue. The displayed score measures word overlap on a 0–1 scale. Wording, spelling and language affect results. These thresholds are starting values for the synthetic demo. Before using suggestions operationally, try an unseen sample from your team's history and count both incorrect suggestions and manual reviews.

## Development

Run `node --test model.test.js` with Node.js 22 or later. The browser application uses plain JavaScript. All bundled tickets are fictional.
