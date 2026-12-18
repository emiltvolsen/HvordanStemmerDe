// The Express app: serves the frontend files and our own JSON API.
//
// "dotenv/config" must be the first import: it reads the .env file and puts
// its values into process.env before any other module looks at them.
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { listVotes, listVotesInFull, getVote, getDataSource, getSince } from './src/votesService.js';
import { buildMpDetail, buildMpStats } from './src/mpStats.js';
import { buildStatementDetail, buildStatementStats, isContested } from './src/statementStats.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Everything in /public is sent to the browser as-is (HTML, CSS, JS).
app.use(express.static(path.join(import.meta.dirname, 'public')));

// GET /api/votes → the list of votes, newest first (without the 179 MP rows).
app.get('/api/votes', async (req, res, next) => {
  try {
    const votes = await listVotes();
    res.json({ source: getDataSource(), since: await getSince(), votes });
  } catch (error) {
    next(error); // hand the error to the error handler at the bottom
  }
});

// GET /api/votes/123 → one vote, including how every MP voted.
app.get('/api/votes/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Afstemningens id skal være et helt tal.' });
    }

    const vote = await getVote(id);
    if (!vote) {
      return res.status(404).json({ error: `Der findes ingen afstemning med id ${id}.` });
    }

    res.json(vote);
  } catch (error) {
    next(error);
  }
});

// GET /api/mps → how every member has voted across the whole session.
app.get('/api/mps', async (req, res, next) => {
  try {
    const votes = await listVotesInFull();
    res.json({
      source: getDataSource(),
      since: await getSince(),
      votes: votes.length,
      mps: buildMpStats(votes),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/mps/18713 → one member, with every vote they took part in.
app.get('/api/mps/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Medlemmets id skal være et helt tal.' });
    }

    const mp = buildMpDetail(await listVotesInFull(), id);
    if (!mp) {
      return res.status(404).json({ error: `Der findes intet medlem med id ${id}.` });
    }

    res.json(mp);
  } catch (error) {
    next(error);
  }
});

// GET /api/statements → the eleven statements, with each party's record.
app.get('/api/statements', async (req, res, next) => {
  try {
    const votes = await listVotesInFull();
    res.json({
      source: getDataSource(),
      since: await getSince(),
      votes: votes.length,
      // How much of the session was actually a disagreement. The
      // statement figures cannot be read without this number.
      contested: votes.filter(isContested).length,
      statements: buildStatementStats(votes),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/statements/strafferammer → one statement and the bills behind it.
app.get('/api/statements/:id', async (req, res, next) => {
  try {
    const statement = buildStatementDetail(await listVotesInFull(), req.params.id);
    if (!statement) {
      return res.status(404).json({ error: `Der findes intet udsagn med navnet ${req.params.id}.` });
    }

    res.json(statement);
  } catch (error) {
    next(error);
  }
});

// Any other /api/... address: answer with JSON instead of Express's HTML page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ukendt API-adresse.' });
});

// Error handler. (Error texts are Danish because the frontend shows them to users.)
// Express knows it is one because it takes four arguments.
// Every next(error) above ends up here, so the frontend always gets JSON back.
app.use((error, req, res, next) => {
  console.error(error);
  // ftApi.js marks its errors with status 502 ("the API we depend on failed").
  res.status(error.status || 500).json({ error: error.message || 'Noget gik galt.' });
});

app.listen(PORT, () => {
  console.log(`Folketing votes running at http://localhost:${PORT}`);
  console.log(`Data source: ${getDataSource()}`);
});
