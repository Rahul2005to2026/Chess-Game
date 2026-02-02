from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import json
from datetime import datetime
import os

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

# In-memory storage for game states (in production, use a database)
games = {}
current_game_id = 1

class ChessLogic:
    @staticmethod
    def validate_move(game_state, from_pos, to_pos):
        """Validate a chess move using chess logic"""
        # Extract positions
        from_row, from_col = from_pos
        to_row, to_col = to_pos
        
        # Basic validation
        if not (0 <= from_row < 8 and 0 <= from_col < 8 and
                0 <= to_row < 8 and 0 <= to_col < 8):
            return False, "Position out of bounds"
        
        piece = game_state['board'][from_row][from_col]
        target_piece = game_state['board'][to_row][to_col]
        
        if not piece:
            return False, "No piece at source position"
        
        if piece['color'] != game_state['current_player']:
            return False, "Not your turn"
        
        if target_piece and target_piece['color'] == piece['color']:
            return False, "Cannot capture your own piece"
        
        # Simplified move validation (for demonstration)
        # In a real game, implement full chess rules
        
        return True, "Move valid"
    
    @staticmethod
    def is_checkmate(game_state, player):
        """Check if player is in checkmate (simplified)"""
        # This is a simplified checkmate logic
        # In a real implementation, you would check all possible moves
        board = game_state['board']
        
        # Find the king
        king_pos = None
        for row in range(8):
            for col in range(8):
                piece = board[row][col]
                if piece and piece['type'] == 'king' and piece['color'] == player:
                    king_pos = (row, col)
                    break
            if king_pos:
                break
        
        if not king_pos:
            return True
        
        # Check if any piece can capture the king
        opponent = 'black' if player == 'white' else 'white'
        for row in range(8):
            for col in range(8):
                piece = board[row][col]
                if piece and piece['color'] == opponent:
                    # Check if this piece can move to king's position
                    if ChessLogic.can_capture(piece, (row, col), king_pos, board):
                        return True
        
        return False
    
    @staticmethod
    def can_capture(piece, from_pos, to_pos, board):
        """Check if a piece can capture at a given position (simplified)"""
        from_row, from_col = from_pos
        to_row, to_col = to_pos
        
        # Simplified capture logic
        if piece['type'] == 'pawn':
            direction = 1 if piece['color'] == 'black' else -1
            return (to_row == from_row + direction and 
                    abs(to_col - from_col) == 1)
        
        elif piece['type'] == 'knight':
            row_diff = abs(to_row - from_row)
            col_diff = abs(to_col - from_col)
            return (row_diff == 2 and col_diff == 1) or (row_diff == 1 and col_diff == 2)
        
        # Add more piece logic here...
        
        return False

def initialize_board():
    """Initialize a new chess board"""
    board = [[None for _ in range(8)] for _ in range(8)]
    
    # Set up pawns
    for i in range(8):
        board[1][i] = {'type': 'pawn', 'color': 'black', 'symbol': '♟'}
        board[6][i] = {'type': 'pawn', 'color': 'white', 'symbol': '♙'}
    
    # Set up other pieces
    pieces = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']
    
    for i, piece in enumerate(pieces):
        board[0][i] = {'type': piece, 'color': 'black', 'symbol': get_piece_symbol(piece, 'black')}
        board[7][i] = {'type': piece, 'color': 'white', 'symbol': get_piece_symbol(piece, 'white')}
    
    return board

def get_piece_symbol(piece_type, color):
    """Get Unicode symbol for chess piece"""
    symbols = {
        'king': '♔' if color == 'white' else '♚',
        'queen': '♕' if color == 'white' else '♛',
        'rook': '♖' if color == 'white' else '♜',
        'bishop': '♗' if color == 'white' else '♝',
        'knight': '♘' if color == 'white' else '♞',
        'pawn': '♙' if color == 'white' else '♟'
    }
    return symbols.get(piece_type, '?')

def get_move_notation(from_pos, to_pos, piece, captured_piece):
    """Generate algebraic notation for move"""
    columns = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    from_row, from_col = from_pos
    to_row, to_col = to_pos
    
    piece_symbol = '' if piece['type'] == 'pawn' else piece['type'][0].upper()
    capture_symbol = 'x' if captured_piece else ''
    
    return f"{piece_symbol}{capture_symbol}{columns[to_col]}{8-to_row}"

@app.route('/')
def index():
    """Serve the main HTML page"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    """Serve static files (CSS, JS)"""
    return send_from_directory('.', path)

@app.route('/api/new_game', methods=['POST'])
def new_game():
    """Create a new chess game"""
    global current_game_id
    
    game_id = str(current_game_id)
    current_game_id += 1
    
    board = initialize_board()
    
    game_state = {
        'board': board,
        'current_player': 'white',
        'move_history': [],
        'captured_pieces': {'white': [], 'black': []},
        'game_active': True,
        'created_at': datetime.now().isoformat()
    }
    
    games[game_id] = game_state
    
    return jsonify({
        'game_id': game_id,
        'state': game_state,
        'message': 'New game created successfully'
    })

@app.route('/api/move', methods=['POST'])
def make_move():
    """Make a move in the chess game"""
    data = request.json
    game_id = data.get('game_id')
    from_pos = data.get('from')
    to_pos = data.get('to')
    
    if game_id not in games:
        return jsonify({'error': 'Game not found'}), 404
    
    game_state = games[game_id]
    
    # Validate move
    is_valid, message = ChessLogic.validate_move(game_state, from_pos, to_pos)
    
    if not is_valid:
        return jsonify({'error': message}), 400
    
    # Execute move
    from_row, from_col = from_pos
    to_row, to_col = to_pos
    
    piece = game_state['board'][from_row][from_col]
    target_piece = game_state['board'][to_row][to_col]
    
    # Handle capture
    if target_piece:
        game_state['captured_pieces'][game_state['current_player']].append(target_piece)
    
    # Move piece
    game_state['board'][to_row][to_col] = piece
    game_state['board'][from_row][from_col] = None
    
    # Record move
    move_notation = get_move_notation(from_pos, to_pos, piece, target_piece)
    game_state['move_history'].append({
        'move': move_notation,
        'from': from_pos,
        'to': to_pos,
        'player': game_state['current_player']
    })
    
    # Switch player
    game_state['current_player'] = 'black' if game_state['current_player'] == 'white' else 'white'
    
    # Check for checkmate
    if ChessLogic.is_checkmate(game_state, game_state['current_player']):
        game_state['game_active'] = False
        winner = 'white' if game_state['current_player'] == 'black' else 'black'
        message = f'Checkmate! {winner.capitalize()} wins!'
    else:
        message = 'Move successful'
    
    games[game_id] = game_state
    
    return jsonify({
        'success': True,
        'message': message,
        'new_state': game_state
    })

@app.route('/api/game/<game_id>', methods=['GET'])
def get_game(game_id):
    """Get current game state"""
    if game_id not in games:
        return jsonify({'error': 'Game not found'}), 404
    
    return jsonify({
        'game_id': game_id,
        'state': games[game_id]
    })

@app.route('/api/undo/<game_id>', methods=['POST'])
def undo_move(game_id):
    """Undo the last move"""
    if game_id not in games:
        return jsonify({'error': 'Game not found'}), 404
    
    game_state = games[game_id]
    
    if not game_state['move_history']:
        return jsonify({'error': 'No moves to undo'}), 400
    
    last_move = game_state['move_history'].pop()
    
    # Restore board state
    game_state['board'][last_move['from'][0]][last_move['from'][1]] = \
        game_state['board'][last_move['to'][0]][last_move['to'][1]]
    game_state['board'][last_move['to'][0]][last_move['to'][1]] = None
    
    # Switch player back
    game_state['current_player'] = last_move['player']
    game_state['game_active'] = True
    
    games[game_id] = game_state
    
    return jsonify({
        'success': True,
        'message': 'Move undone',
        'new_state': game_state
    })

@app.route('/api/test', methods=['GET'])
def test_api():
    """Test endpoint to verify API is working"""
    return jsonify({
        'status': 'online',
        'message': 'Chess API is running successfully!',
        'timestamp': datetime.now().isoformat(),
        'active_games': len(games)
    })

if __name__ == '__main__':
    print("=" * 60)
    print("Professional Chess Game Server")
    print("=" * 60)
    print("\nServer is starting...")
    print(f"\nFrontend available at: http://127.0.0.1:5000")
    print("API available at: http://127.0.0.1:5000/api")
    print("\nEndpoints:")
    print("  GET  /              - Main chess game interface")
    print("  GET  /api/test      - Test API connection")
    print("  POST /api/new_game  - Create new game")
    print("  POST /api/move      - Make a move")
    print("  GET  /api/game/<id> - Get game state")
    print("  POST /api/undo/<id> - Undo last move")
    print("\nPress CTRL+C to stop the server")
    print("=" * 60)
    
    app.run(debug=True, port=5000)