const socket = io(); // подключаемся к серверу

// Элементы страницы
const loginDiv = document.getElementById('login');
const gameDiv = document.getElementById('game');
const resultDiv = document.getElementById('result');
const myNameSpan = document.getElementById('myName');
const opponentNameSpan = document.getElementById('opponentName');
const statusP = document.getElementById('status');
const resultMessage = document.getElementById('resultMessage');
const myMoveSpan = document.getElementById('myMove');
const opponentMoveSpan = document.getElementById('opponentMove');

let myId = null; // будем знать, кто я: player1 или player2

// Нажатие кнопки "Играть"
document.getElementById('playBtn').addEventListener('click', () => {
    const name = document.getElementById('name').value.trim();
    if (name) {
        socket.emit('join', name); // отправляем имя на сервер
        loginDiv.style.display = 'none'; // прячем форму входа
        gameDiv.style.display = 'block'; // показываем игровую область
        myNameSpan.textContent = name; // показываем своё имя
        statusP.textContent = 'Ожидание соперника...';
    }
});

// Нажатие на кнопки выбора хода
document.querySelectorAll('.move').forEach(btn => {
    btn.addEventListener('click', () => {
        const move = btn.getAttribute('data-move');
        socket.emit('choice', move); // отправляем выбор на сервер
        statusP.textContent = 'Ты выбрал ' + move + '. Ждём соперника...';
        // блокируем кнопки, чтобы не нажимали повторно
        document.querySelectorAll('.move').forEach(b => b.disabled = true);
    });
});

// Кнопка "Ещё раунд"
document.getElementById('againBtn').addEventListener('click', () => {
    resultDiv.style.display = 'none';
    gameDiv.style.display = 'block';
    statusP.textContent = 'Выбери ход!';
    // разблокируем кнопки
    document.querySelectorAll('.move').forEach(b => b.disabled = false);
});

// Событие от сервера: начало игры (соперник найден)
socket.on('start', (data) => {
    myId = data.yourId; // запоминаем, player1 или player2
    opponentNameSpan.textContent = data.opponent;
    statusP.textContent = 'Игра началась! Твой ход.';
    gameDiv.style.display = 'block';
});

// Событие: результат раунда
socket.on('result', (data) => {
    gameDiv.style.display = 'none';
    resultDiv.style.display = 'block';

    // Определяем, что выбрал я и соперник
    let myMove, oppMove;
    if (myId === 'player1') {
        myMove = data.moves.player1;
        oppMove = data.moves.player2;
    } else {
        myMove = data.moves.player2;
        oppMove = data.moves.player1;
    }
    myMoveSpan.textContent = myMove;
    opponentMoveSpan.textContent = oppMove;

    // Формируем сообщение о результате
    if (data.tie) {
        resultMessage.textContent = 'Ничья!';
    } else if (data.winner === myNameSpan.textContent) {
        resultMessage.textContent = 'Ты выиграл! 🎉';
    } else {
        resultMessage.textContent = 'Ты проиграл. 😢';
    }
});

// Событие: соперник отключился
socket.on('opponent_left', () => {
    alert('Соперник покинул игру. Возвращаемся в лобби.');
    location.reload(); // перезагружаем страницу для новой игры
});