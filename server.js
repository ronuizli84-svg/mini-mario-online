
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

const rooms = {};

function makeRoomCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

io.on("connection", (socket) => {
  console.log("Игрок подключился:", socket.id);

  socket.on("createRoom", () => {
    let code = makeRoomCode();

    while (rooms[code]) {
      code = makeRoomCode();
    }

    rooms[code] = {
      players: {}
    };

    rooms[code].players[socket.id] = {
      x: -3,
      y: 0
    };

    socket.join(code);
    socket.data.room = code;

    socket.emit("roomCreated", code);
    console.log("Создана комната:", code);
  });

  socket.on("joinRoom", (code) => {
    code = String(code || "").trim().toUpperCase();

    const room = rooms[code];

    if (!room) {
      socket.emit("joinError", "Комната не найдена");
      return;
    }

    if (Object.keys(room.players).length >= 4) {
      socket.emit("joinError", "Комната заполнена");
      return;
    }

    room.players[socket.id] = {
      x: -3,
      y: 0
    };

    socket.join(code);
    socket.data.room = code;

    socket.emit("roomJoined", code);

    io.to(code).emit("playersUpdate", room.players);
  });

  socket.on("playerMove", (position) => {
    const code = socket.data.room;
    if (!code || !rooms[code]) return;

    const player = rooms[code].players[socket.id];
    if (!player) return;

    if (
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y)
    ) return;

    player.x = position.x;
    player.y = position.y;

    io.to(code).emit("playersUpdate", rooms[code].players);
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;

    if (code && rooms[code]) {
      delete rooms[code].players[socket.id];

      io.to(code).emit("playersUpdate", rooms[code].players);

      if (Object.keys(rooms[code].players).length === 0) {
        delete rooms[code];
      }
    }

    console.log("Игрок отключился:", socket.id);
  });
});

const PORT = process.env.PORT || 5500;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Mini Mario Online запущен на порту ${PORT}`);
});
