
const container = document.getElementById("canvas-container");

const colorInput = document.getElementById("color");
const sizeInput = document.getElementById("size");

let color = "#000000";
let brushSize = 5;

let tool = "brush";
let drawing = false;
let drawingLayer = null;
let drawingErasing = false;

let layers = [];
let activeLayer = 0;
let history = [];

const WIDTH = 2000;
const HEIGHT = 1400;

// CREATE LAYER

function createLayer(name) {
    const canvas = document.createElement("canvas");

    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.className = "paint-layer";

    container.appendChild(canvas);

    return {
        name,
        canvas,
        ctx: canvas.getContext("2d"),
        opacity: 100,
        visible: true
    };
}

// INITIAL LAYERS

for (let i = 1; i <= 4; i++) {
    layers.push(createLayer("Layer " + i));
}

updateLayers();

// ACTIVE LAYER

function getLayer() {
    return layers[activeLayer];
}

// POSITION

function getPosition(e) {
    const rect = container.getBoundingClientRect();

    return {
        x: Math.floor((e.clientX - rect.left) * WIDTH / rect.width),
        y: Math.floor((e.clientY - rect.top) * HEIGHT / rect.height)
    };
}

// HISTORY

function saveHistory() {
    history.push(layers.map(layer => ({
        image: layer.ctx.getImageData(0, 0, WIDTH, HEIGHT),
        opacity: layer.opacity,
        visible: layer.visible,
        name: layer.name
    })));

    if (history.length > 5) {
        history.shift();
    }
}

// TOOL SELECTION

function selectTool(selectedTool) {
    tool = selectedTool;

    document.querySelectorAll(".tool").forEach(button => {
        button.classList.remove("active");
    });

    const button = document.getElementById(
        selectedTool === "eraser"
            ? "eraser"
            : selectedTool === "brush"
                ? "brush-tool"
                : "bucket-tool"
    );

    if (button) {
        button.classList.add("active");
    }

    container.style.cursor =
        selectedTool === "bucket" ? "cell" : "crosshair";
}

document.getElementById("brush-tool").addEventListener("click", () => {
    selectTool("brush");
});

document.getElementById("bucket-tool").addEventListener("click", () => {
    selectTool("bucket");
});

document.getElementById("eraser").addEventListener("click", () => {
    selectTool("eraser");
});

// DRAWING

function startDrawing(e) {
    if (drawing) return;

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    const pos = getPosition(e);

    // BUCKET TOOL

    if (tool === "bucket") {
        bucketFill(pos.x, pos.y);
        return;
    }

    // BRUSH / ERASER

    drawing = true;
    drawingLayer = layer;
    drawingErasing = tool === "eraser";

    layer.canvas.setPointerCapture(e.pointerId);

    saveHistory();

    layer.ctx.beginPath();
    layer.ctx.moveTo(pos.x, pos.y);
    layer.ctx.lineTo(pos.x, pos.y);

    layer.ctx.strokeStyle = color;
    layer.ctx.lineWidth = brushSize;
    layer.ctx.lineCap = "round";
    layer.ctx.lineJoin = "round";

    if (drawingErasing) {
        layer.ctx.globalCompositeOperation = "destination-out";
    }

    layer.ctx.stroke();
    layer.ctx.globalCompositeOperation = "source-over";
}

function moveDrawing(e) {
    if (!drawing || !drawingLayer) return;

    const layer = drawingLayer;
    const pos = getPosition(e);

    layer.ctx.lineTo(pos.x, pos.y);

    layer.ctx.strokeStyle = color;
    layer.ctx.lineWidth = brushSize;
    layer.ctx.lineCap = "round";
    layer.ctx.lineJoin = "round";

    if (drawingErasing) {
        layer.ctx.globalCompositeOperation = "destination-out";
    }

    layer.ctx.stroke();
    layer.ctx.globalCompositeOperation = "source-over";
}

function stopDrawing() {
    drawing = false;
    drawingLayer = null;
}

// POINTER EVENTS

container.addEventListener("pointerdown", startDrawing);
container.addEventListener("pointermove", moveDrawing);
container.addEventListener("pointerup", stopDrawing);
container.addEventListener("pointercancel", stopDrawing);

// COLOR AND SIZE

colorInput.addEventListener("input", e => {
    color = e.target.value;
});

sizeInput.addEventListener("input", e => {
    brushSize = Number(e.target.value);
});

// BUCKET FILL

function bucketFill(x, y) {
    const layer = getLayer();

    if (!layer || !layer.visible) return;

    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) {
        return;
    }

    // CREATE COMBINED IMAGE OF VISIBLE LAYERS

    const merged = document.createElement("canvas");

    merged.width = WIDTH;
    merged.height = HEIGHT;

    const mergedCtx = merged.getContext("2d");

    layers.forEach(item => {
        if (!item.visible) return;

        mergedCtx.globalAlpha = item.opacity / 100;
        mergedCtx.drawImage(item.canvas, 0, 0);
    });

    mergedCtx.globalAlpha = 1;

    const mergedData = mergedCtx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const layerData = layer.ctx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const pixels = mergedData.data;
    const output = layerData.data;

    const start = (y * WIDTH + x) * 4;

    const targetR = pixels[start];
    const targetG = pixels[start + 1];
    const targetB = pixels[start + 2];
    const targetA = pixels[start + 3];

    // GET SELECTED COLOR

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = 1;
    colorCanvas.height = 1;

    const colorCtx = colorCanvas.getContext("2d");

    colorCtx.fillStyle = color;
    colorCtx.fillRect(0, 0, 1, 1);

    const fill = colorCtx.getImageData(0, 0, 1, 1).data;

    // DON'T FILL THE SAME COLOR

    if (
        targetR === fill[0] &&
        targetG === fill[1] &&
        targetB === fill[2] &&
        targetA === fill[3]
    ) {
        return;
    }

    // FLOOD FILL

    const total = WIDTH * HEIGHT;
    const visited = new Uint8Array(total);
    const stack = new Uint32Array(total);

    let stackSize = 0;

    const startIndex = y * WIDTH + x;

    stack[stackSize++] = startIndex;
    visited[startIndex] = 1;

    function matches(index) {
        const i = index * 4;

        return (
            pixels[i] === targetR &&
            pixels[i + 1] === targetG &&
            pixels[i + 2] === targetB &&
            pixels[i + 3] === targetA
        );
    }

    while (stackSize > 0) {
        const index = stack[--stackSize];

        const i = index * 4;

        // PAINT PIXEL ON ACTIVE LAYER

        output[i] = fill[0];
        output[i + 1] = fill[1];
        output[i + 2] = fill[2];
        output[i + 3] = fill[3];

        const px = index % WIDTH;
        const py = Math.floor(index / WIDTH);

        // LEFT

        if (px > 0) {
            const next = index - 1;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // RIGHT

        if (px < WIDTH - 1) {
            const next = index + 1;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // UP

        if (py > 0) {
            const next = index - WIDTH;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // DOWN

        if (py < HEIGHT - 1) {
            const next = index + WIDTH;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }
    }

    saveHistory();
    layer.ctx.putImageData(layerData, 0, 0);
}

// LAYER SYSTEM

function updateLayers() {
    const list = document.getElementById("layers-list");

    list.innerHTML = "";

    layers.forEach((layer, index) => {
        layer.canvas.style.display = layer.visible ? "block" : "none";
        layer.canvas.style.zIndex = index;
        layer.canvas.style.opacity = layer.opacity / 100;

        const item = document.createElement("div");

        item.className = "layer-item";

        if (index === activeLayer) {
            item.classList.add("active");
        }

        item.textContent =
            (layer.visible ? "👁 " : "🚫 ") + layer.name;

        item.addEventListener("click", () => {
            activeLayer = index;
            updateLayers();
        });

        list.appendChild(item);
    });

    const selected = getLayer();

    if (selected) {
        document.getElementById("layer-opacity").value =
            selected.opacity;

        document.getElementById("opacity-value").textContent =
            selected.opacity + "%";
    }
}

// ADD LAYER

document.getElementById("add-layer").addEventListener("click", () => {
    saveHistory();

    const layer = createLayer("Layer " + (layers.length + 1));

    layers.push(layer);
    activeLayer = layers.length - 1;

    updateLayers();
});

// DELETE LAYER

document.getElementById("delete-layer").addEventListener("click", () => {
    if (layers.length <= 1) {
        alert("You need at least one layer!");
        return;
    }

    saveHistory();

    layers[activeLayer].canvas.remove();
    layers.splice(activeLayer, 1);

    activeLayer = Math.max(0, activeLayer - 1);

    updateLayers();
});

// OPACITY

document.getElementById("layer-opacity").addEventListener("input", e => {
    const layer = getLayer();

    if (!layer) return;

    layer.opacity = Number(e.target.value);

    document.getElementById("opacity-value").textContent =
        layer.opacity + "%";

    layer.canvas.style.opacity = layer.opacity / 100;
});

// CLEAR

document.getElementById("clear").addEventListener("click", () => {
    const layer = getLayer();

    if (!layer) return;

    saveHistory();
    layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);
});

// UNDO

document.getElementById("undo").addEventListener("click", () => {
    if (history.length === 0) return;

    const previous = history.pop();

    layers.forEach(layer => layer.canvas.remove());

    layers = previous.map(data => {
        const layer = createLayer(data.name);

        layer.ctx.putImageData(data.image, 0, 0);
        layer.opacity = data.opacity;
        layer.visible = data.visible;

        return layer;
    });

    activeLayer = Math.min(activeLayer, layers.length - 1);

    updateLayers();
});

// SAVE PNG

document.getElementById("save").addEventListener("click", () => {
    const output = document.createElement("canvas");

    output.width = WIDTH;
    output.height = HEIGHT;

    const outCtx = output.getContext("2d");

    layers.forEach(layer => {
        if (!layer.visible) return;

        outCtx.globalAlpha = layer.opacity / 100;
        outCtx.drawImage(layer.canvas, 0, 0);
    });

    outCtx.globalAlpha = 1;

    const link = document.createElement("a");

    link.download = "my-drawing.png";
    link.href = output.toDataURL("image/png");
    link.click();
});

// UPLOAD IMAGE

document.getElementById("upload").addEventListener("change", e => {
    const file = e.target.files[0];

    if (!file) return;

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
        const layer = getLayer();

        if (!layer) {
            URL.revokeObjectURL(url);
            return;
        }

        saveHistory();

        layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);

        const scale = Math.min(
            WIDTH / img.width,
            HEIGHT / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        layer.ctx.drawImage(
            img,
            (WIDTH - width) / 2,
            (HEIGHT - height) / 2,
            width,
            height
        );

        URL.revokeObjectURL(url);
    };

    img.onerror = () => {
        URL.revokeObjectURL(url);
        alert("Cannot open this image!");
    };

    img.src = url;
    e.target.value = "";
});

// DEFAULT TOOL

selectTool("brush");
