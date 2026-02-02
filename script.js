class ChessGame {
    constructor() {
        this.board = [];
        this.currentPlayer = 'white';
        this.selectedPiece = null;
        this.possibleMoves = [];
        this.moveHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.gameActive = true;
        this.timerWhite = 600;
        this.timerBlack = 600;
        this.gameId = null;
        this.useBackend = false;
        
        this.initGame();
        this.setupEventListeners();
        this.startTimers();
        this.testBackendConnection();
    }

    async testBackendConnection() {
        try {
            const response = await fetch('http://127.0.0.1:5000/api/test');
            if (response.ok) {
                const data = await response.json();
                console.log('Backend connected:', data.message);
                this.useBackend = true;
                this.createBackendGame();
            }
        } catch (error) {
            console.log('Using frontend-only mode. Backend not available.');
            this.initBoard();
            this.renderBoard();
        }
    }

    async createBackendGame() {
        try {
            const response = await fetch('http://127.0.0.1:5000/api/new_game', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            if (response.ok) {
                const data = await response.json();
                this.gameId = data.game_id;
                this.board = data.state.board;
                this.currentPlayer = data.state.current_player;
                this.moveHistory = data.state.move_history;
                this.capturedPieces = data.state.captured_pieces;
                this.gameActive = data.state.game_active;
                
                console.log('Backend game created with ID:', this.gameId);
                this.renderBoard();
                this.updateGameInfo();
                this.updateMoveHistory();
                this.updateCapturedPieces();
            }
        } catch (error) {
            console.error('Failed to create backend game:', error);
            this.initBoard();
            this.renderBoard();
        }
    }

    initGame() {
        // If backend is not available, use frontend-only mode
        if (!this.useBackend) {
            this.initBoard();
            this.renderBoard();
        }
    }

    initBoard() {
        this.board = Array(8).fill().map(() => Array(8).fill(null));
        
        // Set up pawns
        for (let i = 0; i < 8; i++) {
            this.board[1][i] = { type: 'pawn', color: 'black', symbol: '♟' };
            this.board[6][i] = { type: 'pawn', color: 'white', symbol: '♙' };
        }
        
        // Set up other pieces
        const pieces = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
        
        pieces.forEach((piece, i) => {
            this.board[0][i] = { 
                type: piece, 
                color: 'black', 
                symbol: this.getPieceSymbol(piece, 'black') 
            };
            this.board[7][i] = { 
                type: piece, 
                color: 'white', 
                symbol: this.getPieceSymbol(piece, 'white') 
            };
        });
    }

    getPieceSymbol(piece, color) {
        const symbols = {
            'king': color === 'white' ? '♔' : '♚',
            'queen': color === 'white' ? '♕' : '♛',
            'rook': color === 'white' ? '♖' : '♜',
            'bishop': color === 'white' ? '♗' : '♝',
            'knight': color === 'white' ? '♘' : '♞',
            'pawn': color === 'white' ? '♙' : '♟'
        };
        return symbols[piece];
    }

    renderBoard() {
        const boardElement = document.getElementById('chess-board');
        boardElement.innerHTML = '';
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                square.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.row = row;
                square.dataset.col = col;
                
                const piece = this.board[row][col];
                if (piece) {
                    square.textContent = piece.symbol;
                    square.style.color = piece.color === 'white' ? '#ffffff' : '#000000';
                    square.style.textShadow = piece.color === 'white' ? '2px 2px 4px rgba(0,0,0,0.5)' : '2px 2px 4px rgba(255,255,255,0.5)';
                }
                
                if (this.selectedPiece && this.selectedPiece.row === row && this.selectedPiece.col === col) {
                    square.classList.add('selected');
                }
                
                if (this.possibleMoves.some(move => move.row === row && move.col === col)) {
                    square.classList.add('possible-move');
                }
                
                square.addEventListener('click', () => this.handleSquareClick(row, col));
                boardElement.appendChild(square);
            }
        }
        
        this.updateGameInfo();
    }

    async handleSquareClick(row, col) {
        if (!this.gameActive) return;
        
        const piece = this.board[row][col];
        
        // If clicking on a possible move position
        if (this.possibleMoves.some(move => move.row === row && move.col === col)) {
            await this.movePiece(this.selectedPiece.row, this.selectedPiece.col, row, col);
            this.selectedPiece = null;
            this.possibleMoves = [];
            this.renderBoard();
            return;
        }
        
        // If clicking on a piece
        if (piece && piece.color === this.currentPlayer) {
            this.selectedPiece = { row, col, piece };
            this.calculatePossibleMoves(row, col, piece);
            this.renderBoard();
        } else {
            this.selectedPiece = null;
            this.possibleMoves = [];
            this.renderBoard();
        }
    }

    calculatePossibleMoves(row, col, piece) {
        this.possibleMoves = [];
        
        const directions = {
            pawn: piece.color === 'white' ? 
                [[-1, 0], [-1, -1], [-1, 1]] : 
                [[1, 0], [1, -1], [1, 1]],
            rook: [[-1, 0], [1, 0], [0, -1], [0, 1]],
            knight: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]],
            bishop: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
            queen: [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]],
            king: [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]
        };
        
        const moves = directions[piece.type];
        
        for (const [dr, dc] of moves) {
            let newRow = row + dr;
            let newCol = col + dc;
            
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const targetPiece = this.board[newRow][newCol];
                
                if (piece.type === 'pawn') {
                    if (dc === 0 && !targetPiece) {
                        this.possibleMoves.push({ row: newRow, col: newCol });
                        
                        if ((piece.color === 'white' && row === 6) || (piece.color === 'black' && row === 1)) {
                            const doubleRow = row + (piece.color === 'white' ? -2 : 2);
                            if (!this.board[doubleRow][col]) {
                                this.possibleMoves.push({ row: doubleRow, col });
                            }
                        }
                    } else if (dc !== 0 && targetPiece && targetPiece.color !== piece.color) {
                        this.possibleMoves.push({ row: newRow, col: newCol });
                    }
                } else if (piece.type === 'knight') {
                    if (!targetPiece || targetPiece.color !== piece.color) {
                        this.possibleMoves.push({ row: newRow, col: newCol });
                    }
                } else {
                    let currentRow = newRow;
                    let currentCol = newCol;
                    
                    while (currentRow >= 0 && currentRow < 8 && currentCol >= 0 && currentCol < 8) {
                        const currentPiece = this.board[currentRow][currentCol];
                        
                        if (!currentPiece) {
                            this.possibleMoves.push({ row: currentRow, col: currentCol });
                        } else if (currentPiece.color !== piece.color) {
                            this.possibleMoves.push({ row: currentRow, col: currentCol });
                            break;
                        } else {
                            break;
                        }
                        
                        if (piece.type === 'king') break;
                        
                        currentRow += dr;
                        currentCol += dc;
                    }
                }
            }
        }
    }

    async movePiece(fromRow, fromCol, toRow, toCol) {
        if (this.useBackend && this.gameId) {
            await this.makeBackendMove(fromRow, fromCol, toRow, toCol);
        } else {
            this.makeFrontendMove(fromRow, fromCol, toRow, toCol);
        }
    }

    makeFrontendMove(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow][fromCol];
        const capturedPiece = this.board[toRow][toCol];
        
        const moveNotation = this.getMoveNotation(fromRow, fromCol, toRow, toCol, piece, capturedPiece);
        this.moveHistory.push({
            move: moveNotation,
            piece: piece,
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol }
        });
        
        if (capturedPiece) {
            this.capturedPieces[this.currentPlayer].push(capturedPiece);
            this.updateCapturedPieces();
        }
        
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = null;
        
        if (piece.type === 'pawn' && (toRow === 0 || toRow === 7)) {
            piece.type = 'queen';
            piece.symbol = this.getPieceSymbol('queen', piece.color);
        }
        
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
        this.checkGameStatus();
        this.updateMoveHistory();
    }

    async makeBackendMove(fromRow, fromCol, toRow, toCol) {
        try {
            const response = await fetch('http://127.0.0.1:5000/api/move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    game_id: this.gameId,
                    from: [fromRow, fromCol],
                    to: [toRow, toCol]
                })
            });
            
            if (response.ok) {
                const data = await response.json();
                this.board = data.new_state.board;
                this.currentPlayer = data.new_state.current_player;
                this.moveHistory = data.new_state.move_history;
                this.capturedPieces = data.new_state.captured_pieces;
                this.gameActive = data.new_state.game_active;
                
                this.updateMoveHistory();
                this.updateCapturedPieces();
                
                if (!this.gameActive) {
                    document.getElementById('game-status').textContent = data.message;
                    document.getElementById('game-status').style.color = '#ff6b6b';
                }
            }
        } catch (error) {
            console.error('Failed to make backend move:', error);
            this.makeFrontendMove(fromRow, fromCol, toRow, toCol);
        }
    }

    getMoveNotation(fromRow, fromCol, toRow, toCol, piece, capturedPiece) {
        const columns = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const fromNotation = `${columns[fromCol]}${8 - fromRow}`;
        const toNotation = `${columns[toCol]}${8 - toRow}`;
        const captureSymbol = capturedPiece ? 'x' : '';
        const pieceSymbol = piece.type === 'pawn' ? '' : piece.type[0].toUpperCase();
        
        return `${pieceSymbol}${captureSymbol}${toNotation}`;
    }

    updateGameInfo() {
        document.getElementById('current-turn').textContent = 
            this.currentPlayer.charAt(0).toUpperCase() + this.currentPlayer.slice(1);
        document.getElementById('move-count').textContent = this.moveHistory.length;
        
        const whitePlayer = document.getElementById('white-player');
        const blackPlayer = document.getElementById('black-player');
        
        whitePlayer.style.color = this.currentPlayer === 'white' ? '#4ade80' : '#ffffff';
        blackPlayer.style.color = this.currentPlayer === 'black' ? '#4ade80' : '#000000';
        
        // Update game status
        if (this.gameActive) {
            document.getElementById('game-status').textContent = 'In Progress';
            document.getElementById('game-status').style.color = '#4ade80';
        }
    }

    updateMoveHistory() {
        const historyList = document.getElementById('move-history');
        historyList.innerHTML = '';
        
        this.moveHistory.forEach((moveObj, index) => {
            const moveItem = document.createElement('div');
            moveItem.className = 'move-item';
            moveItem.textContent = `${index + 1}. ${moveObj.move}`;
            historyList.appendChild(moveItem);
        });
        
        historyList.scrollTop = historyList.scrollHeight;
    }

    updateCapturedPieces() {
        const whiteCaptured = document.getElementById('white-captured');
        const blackCaptured = document.getElementById('black-captured');
        
        whiteCaptured.innerHTML = '';
        blackCaptured.innerHTML = '';
        
        this.capturedPieces.white.forEach(piece => {
            const pieceElement = document.createElement('div');
            pieceElement.className = 'captured-piece';
            pieceElement.textContent = piece.symbol;
            pieceElement.style.color = '#000000';
            whiteCaptured.appendChild(pieceElement);
        });
        
        this.capturedPieces.black.forEach(piece => {
            const pieceElement = document.createElement('div');
            pieceElement.className = 'captured-piece';
            pieceElement.textContent = piece.symbol;
            pieceElement.style.color = '#ffffff';
            blackCaptured.appendChild(pieceElement);
        });
    }

    checkGameStatus() {
        const kings = [];
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece && piece.type === 'king') {
                    kings.push(piece.color);
                }
            }
        }
        
        if (kings.length < 2) {
            this.gameActive = false;
            const winner = kings[0] === 'white' ? 'White' : 'Black';
            document.getElementById('game-status').textContent = `Checkmate! ${winner} wins!`;
            document.getElementById('game-status').style.color = '#ff6b6b';
        }
    }

    startTimers() {
        setInterval(() => {
            if (!this.gameActive) return;
            
            if (this.currentPlayer === 'white') {
                this.timerWhite--;
                if (this.timerWhite <= 0) {
                    this.gameActive = false;
                    document.getElementById('game-status').textContent = 'Time\'s up! Black wins!';
                }
            } else {
                this.timerBlack--;
                if (this.timerBlack <= 0) {
                    this.gameActive = false;
                    document.getElementById('game-status').textContent = 'Time\'s up! White wins!';
                }
            }
            
            this.updateTimers();
        }, 1000);
    }

    updateTimers() {
        const formatTime = (seconds) => {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        };
        
        document.getElementById('white-timer').textContent = formatTime(this.timerWhite);
        document.getElementById('black-timer').textContent = formatTime(this.timerBlack);
    }

    async resetGame() {
        if (this.useBackend && this.gameId) {
            await this.createBackendGame();
        } else {
            this.currentPlayer = 'white';
            this.selectedPiece = null;
            this.possibleMoves = [];
            this.moveHistory = [];
            this.capturedPieces = { white: [], black: [] };
            this.gameActive = true;
            this.timerWhite = 600;
            this.timerBlack = 600;
            this.initBoard();
            this.renderBoard();
        }
        
        document.getElementById('game-status').textContent = 'In Progress';
        document.getElementById('game-status').style.color = '#4ade80';
    }

    async undoMove() {
        if (this.useBackend && this.gameId) {
            await this.undoBackendMove();
        } else {
            if (this.moveHistory.length === 0) return;
            
            const lastMove = this.moveHistory.pop();
            
            this.board[lastMove.from.row][lastMove.from.col] = lastMove.piece;
            
            if (this.capturedPieces[this.currentPlayer].length > 0) {
                const capturedPiece = this.capturedPieces[this.currentPlayer].pop();
                this.board[lastMove.to.row][lastMove.to.col] = capturedPiece;
            } else {
                this.board[lastMove.to.row][lastMove.to.col] = null;
            }
            
            this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
            this.gameActive = true;
            this.selectedPiece = null;
            this.possibleMoves = [];
            this.renderBoard();
        }
    }

    async undoBackendMove() {
        try {
            const response = await fetch(`http://127.0.0.1:5000/api/undo/${this.gameId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            if (response.ok) {
                const data = await response.json();
                this.board = data.new_state.board;
                this.currentPlayer = data.new_state.current_player;
                this.moveHistory = data.new_state.move_history;
                this.capturedPieces = data.new_state.captured_pieces;
                this.gameActive = data.new_state.game_active;
                
                this.selectedPiece = null;
                this.possibleMoves = [];
                this.renderBoard();
                this.updateMoveHistory();
                this.updateCapturedPieces();
            }
        } catch (error) {
            console.error('Failed to undo backend move:', error);
        }
    }

    setupEventListeners() {
        document.getElementById('new-game').addEventListener('click', () => {
            this.resetGame();
        });
        
        document.getElementById('reset-game').addEventListener('click', () => {
            this.resetGame();
        });
        
        document.getElementById('undo-move').addEventListener('click', () => {
            this.undoMove();
        });
    }
}

// Initialize the game when page loads
document.addEventListener('DOMContentLoaded', () => {
    const game = new ChessGame();
    
    // Add connection status indicator
    const statusIndicator = document.createElement('div');
    statusIndicator.id = 'connection-status';
    statusIndicator.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 10px 20px;
        border-radius: 20px;
        font-size: 14px;
        font-weight: bold;
        z-index: 1000;
        display: flex;
        align-items: center;
        gap: 10px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    
    const checkConnection = async () => {
        try {
            const response = await fetch('http://127.0.0.1:5000/api/test');
            if (response.ok) {
                statusIndicator.innerHTML = '<i class="fas fa-wifi" style="color: #4ade80;"></i> Backend Connected';
                statusIndicator.style.background = 'linear-gradient(135deg, #10b981, #059669)';
                statusIndicator.style.color = 'white';
            }
        } catch (error) {
            statusIndicator.innerHTML = '<i class="fas fa-desktop" style="color: #f59e0b;"></i> Frontend Only Mode';
            statusIndicator.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
            statusIndicator.style.color = 'white';
        }
    };
    
    document.body.appendChild(statusIndicator);
    checkConnection();
});