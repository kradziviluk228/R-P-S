// Подключаем необходимые модули
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

// Создаём приложение Express и HTTP сервер
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Разрешаем отдавать статические файлы из папки "public"
app.use(express.static('public'));

// Хранилище для комнат игры
// Каждая комната будет хранить двух игроков и их выборы
const rooms = {};

// Функция для определения победителя
function getWinner(move1, move2) {
    if (move1 === move2) return 'ничья';
    if (
        (move1 === 'камень' && move2 === 'ножницы') ||
        (move1 === 'ножницы' && move2 === 'бумага') ||
        (move1 === 'бумага' && move2 === 'камень')
    ) {
        return 'player1';
    } else {
        return 'player2';
    }
}

// Обработка подключений Socket.IO
io.on('connection', (socket) => {
    console.log('Новый игрок подключился:', socket.id);

    // Событие, когда игрок хочет присоединиться к игре
    socket.on('join', (playerName) => {
        console.log(playerName, 'хочет играть');

        // Ищем свободную комнату (где только один игрок)
        let roomId = null;
        for (let id in rooms) {
            if (rooms[id].players.length === 1) {
                roomId = id;
                break;
            }
        }

        // Если свободной комнаты нет – создаём новую
        if (!roomId) {
            roomId = `room-${Math.random().toString(36).substr(2, 6)}`;
            rooms[roomId] = {
                players: [],
                choices: {}
            };
        }

        // Добавляем игрока в комнату
        socket.join(roomId);
        const playerNumber = rooms[roomId].players.length; // 0 или 1
        const playerId = `player${playerNumber + 1}`; // player1 или player2
        rooms[roomId].players.push({
            id: playerId,
            name: playerName,
            socketId: socket.id
        });
        // Сохраняем информацию о комнате в самом сокете
        socket.roomId = roomId;
        socket.playerId = playerId;

        console.log(`${playerName} присоединился к комнате ${roomId} как ${playerId}`);

        // Если в комнате теперь два игрока – начинаем игру
        if (rooms[roomId].players.length === 2) {
            const player1 = rooms[roomId].players[0];
            const player2 = rooms[roomId].players[1];
            // Сообщаем каждому игроку, что игра начинается, и говорим имя соперника
            io.to(player1.socketId).emit('start', { opponent: player2.name, yourId: 'player1' });
            io.to(player2.socketId).emit('start', { opponent: player1.name, yourId: 'player2' });
        }
    });

    // Событие, когда игрок сделал выбор (камень, ножницы, бумага)
    socket.on('choice', (move) => {
        const roomId = socket.roomId;
        const playerId = socket.playerId;
        if (!roomId || !rooms[roomId]) return;

        // Сохраняем выбор
        rooms[roomId].choices[playerId] = move;
        console.log(`Игрок ${playerId} выбрал ${move}`);

        // Проверяем, выбрали ли оба
        const players = rooms[roomId].players;
        const choices = rooms[roomId].choices;
        if (choices.player1 && choices.player2) {
            // Определяем победителя
            const result = getWinner(choices.player1, choices.player2);
            let winnerName = null;
            if (result === 'player1') {
                winnerName = players[0].name;
            } else if (result === 'player2') {
                winnerName = players[1].name;
            }

            // Отправляем результат всем в комнате
            io.to(roomId).emit('result', {
                winner: winnerName,
                tie: result === 'ничья',
                moves: {
                    player1: choices.player1,
                    player2: choices.player2
                }
            });

            // Очищаем выборы для следующего раунда
            rooms[roomId].choices = {};
        }
    });

    // Событие, когда игрок отключается
    socket.on('disconnect', () => {
        const roomId = socket.roomId;
        if (roomId && rooms[roomId]) {
            // Удаляем игрока из комнаты
            rooms[roomId].players = rooms[roomId].players.filter(p => p.socketId !== socket.id);
            // Если комната опустела – удаляем её
            if (rooms[roomId].players.length === 0) {
                delete rooms[roomId];
            } else {
                // Сообщаем оставшемуся игроку, что соперник ушёл
                io.to(roomId).emit('opponent_left');
            }
        }
        console.log('Игрок отключился:', socket.id);
    });
});

// Запускаем сервер на порту 3000
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});