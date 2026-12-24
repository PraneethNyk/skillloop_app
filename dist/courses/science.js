import {section,workout,read,check} from './model.js';
// Executable examples are run against the real libraries by tests/check_examples.py.
// Each last line evaluates to the first answer. Display options are shuffled in the app.
function examples(rows,prelude){
 return rows.trim().split('\n').map(line=>{
  const [name,body,code,choices,why,...extra]=line.replaceAll('\\n','\n').split('|');
  if(extra.length||!why)throw Error('Malformed example '+name);
  const sample=prelude+'\n'+code;
  const q=check('What does the final expression evaluate to?',choices,why,sample);
  q.verify=true;
  return body?workout(name,read(name,body,code.split('\n').slice(0,-1).join('\n'),'Python'),q):workout(name,q);
 });
}
export const numpy=section('numpy','NumPy','grid','numpy npref',examples(String.raw`
Introduction to NumPy|An ndarray stores elements with a common dtype. Its shape records the length of each axis. A table with two rows and three columns has two dimensions.|a = np.array([[1,2,3],[4,5,6]])\na.shape|(2, 3)~(3, 2)~(6,)|The outer list contains two rows, each with three values.
Weather Station||temps = np.array([26,28,30,32])\ntemps.mean()|29.0~28.0~30.0|Sum the four readings to get 116 and divide by four.
Array Access and Slicing|For a matrix, index rows first and columns second. A colon selects a range. The stop value is excluded. Basic slices generally share memory with the original array.|a = np.arange(6).reshape(2,3)\na[:,1].tolist()|[1, 4]~[3, 4, 5]~[0, 3]|Column index 1 selects the middle element of each row.
Image Processing Exercise||pixels = np.array([[2,4],[8,9]])\npixels[::-1, :].tolist()|[[8, 9], [2, 4]]~[[4, 2], [9, 8]]~[[2, 8], [4, 9]]|A negative row stride reverses the vertical order while keeping columns unchanged.
Array Indexing|Boolean indexing keeps entries where a matching mask is True. Advanced indexing returns a copy of the selected data.|x = np.array([2,5,7,4])\nx[x > 4].tolist()|[5, 7]~[5, 7, 4]~[2, 4]|The strict comparison excludes 4.
Sales Data Analysis||sales = np.array([0,12,40,8])\nsales[sales >= 10].sum()|52~60~2|Only 12 and 40 meet the threshold. sum adds their values.
Array Manipulation|concatenate joins along an existing axis. The other dimensions must match. Axis zero extends the rows of a 2D table.|a = np.ones((2,3))\nnp.concatenate([a,a], axis=0).shape|(4, 3)~(2, 6)~(2, 2, 3)|Two sets of two rows produce four rows.
Scoreboard Game||scores = np.array([8,3,11])\nnp.argmax(scores)|2~11~3|argmax returns the position of the highest score, counting from zero.
Array Manipulation II|stack creates a new axis. With equal length vectors, axis 1 places each input into a separate column.|a = np.array([1,2,3])\nnp.stack([a,a], axis=1).shape|(3, 2)~(2, 3)~(6,)|Three positions are paired across two columns.
Scoreboard Game II||scores = np.array([7,2,9,4])\nnp.sort(scores)[-2:][::-1].tolist()|[9, 7]~[7, 9]~[2, 4]|Sort ascending, take the last two, then reverse them.
Array Operations|Arithmetic on equally shaped arrays normally pairs elements at corresponding positions. The multiplication operator acts element by element.|x = np.array([2,3])\n(x * np.array([4,5])).tolist()|[8, 15]~23~[6, 8]|Multiply 2 by 4 and 3 by 5. A dot product would also sum the results.
Stock Price Analysis||prices = np.array([90,95,92])\nnp.diff(prices).tolist()|[5, -3]~[-5, 3]~[90, 5, -3]|Each difference is the next observation minus the previous one.
Array Reshaping|reshape changes the index layout while preserving the element count. One dimension may be inferred with -1.|x = np.arange(12)\nx.reshape(3,-1).shape|(3, 4)~(4, 3)~(3, 12)|Twelve elements in three rows require four columns.
Photo Organizer||images = np.zeros((5,2,3,3))\nimages.reshape(5,-1).shape|(5, 18)~(5, 6)~(90, 1)|Each of five images has 2 × 3 pixels with three channels.
Broadcasting|NumPy compares trailing dimensions. Two dimensions are compatible when equal or when one is 1. Missing leading dimensions count as 1.|a = np.ones((3,1))\nb = np.arange(4)\n(a+b).shape|(3, 4)~(4, 3)~(3, 1)|The column expands across four columns and the row across three rows.
Store Sales Analysis||units = np.array([[1,2],[3,4]])\nprices = np.array([10,5])\n(units*prices).sum(axis=1).tolist()|[20, 50]~[40, 30]~[15, 35]|Column prices apply to each row. Summing across each row yields store totals.
Array Math|An axis specifies which dimension a reduction removes. In a matrix, summing along axis zero combines rows into column totals.|a = np.array([[1,3],[2,6]])\na.sum(axis=0).tolist()|[3, 9]~[4, 8]~12|The first column totals 3 and the second 9.
Weather Analysis||t = np.array([23,np.nan,29])\nnp.nanmean(t)|26.0~20.0~0.0|nanmean excludes the missing observation from the numerator and denominator.
Array Math II|Population variance averages squared deviations from the mean. The default ddof of zero uses the full count. Sample variance often uses ddof=1.|a = np.array([2,4])\na.var()|1.0~2.0~3.0|The mean is 3 and both squared deviations equal 1.
Weather Analysis II||temps = np.array([23,30,31,32])\nnp.count_nonzero(temps > 30)|2~3~4|The readings 31 and 32 exceed 30. Equality is excluded.
Data Types|A dtype controls representation and item size. Check the range and precision before converting. Each uint16 element occupies two bytes.|x = np.zeros(4,dtype=np.uint16)\nx.nbytes|8~4~16|Four elements times two bytes gives eight payload bytes.
Sensor Data Logger||raw = np.array([10,15],dtype=np.int16)\n(raw.astype(float)/2).tolist()|[5.0, 7.5]~[5, 7]~[20, 30]|Converting to float and using true division preserves the half unit.
Matrix Operations|The @ operator performs matrix multiplication on matrices. The inner dimensions must agree. The result retains the two outer dimensions.|a = np.ones((2,3))\nb = np.ones((3,4))\n(a @ b).shape|(2, 4)~(3, 3)~(4, 2)|Each of two rows combines with four columns.
Linear System Solver||a = np.array([[2,0],[0,3]])\nnp.linalg.solve(a,[8,9]).tolist()|[4.0, 3.0]~[8, 9]~[16, 27]|Solve 2x = 8 and 3y = 9 separately.
Matrix Operations II|The transpose exchanges rows and columns of a 2D matrix. Multiplying a real matrix by its transpose gives pairwise inner products of rows.|a = np.array([[1,2],[2,0]])\n(a @ a.T)[0,1]|2~5~4|The first row dotted with the second is 1 × 2 + 2 × 0.
Linear System Solver II||a = np.array([[1,1],[1,-1]])\nnp.linalg.solve(a,[6,2]).tolist()|[4.0, 2.0]~[2.0, 4.0]~[6, 2]|Adding x + y = 6 and x − y = 2 gives 2x = 8.
Data Analysis|The median is the midpoint of ordered data. It is less sensitive than the mean to a single extreme observation.|x = np.array([1,100,2])\nnp.median(x)|2.0~1.0~34.33|Sort the values as 1, 2, 100. The middle entry is 2.
Weather Data Analysis||rain = np.array([0,8,2,0,5])\nrain[rain>0].mean()|5.0~3.0~8.0|The three rainy days total 15. Excluding dry days changes the denominator.
Scientific Computing|linspace creates evenly spaced samples, including both endpoints by default. With n samples there are n minus one intervals.|t = np.linspace(0,1,5)\nt[1]|0.25~0.2~1.0|Four equal intervals span the unit range.
Projectile Motion||t = np.array([0,1,2])\nh = 10*t - 5*t**2\nh.max()|5~10~0|The idealised model with acceleration −10 gives sampled heights 0, 5 and 0.
Financial Analysis|For a numerical time series, a simple fractional change is the difference divided by the prior nonzero value. Successive factors multiply.|x = np.array([100,120,90])\nnp.round(100*np.diff(x)/x[:-1]).tolist()|[20.0, -25.0]~[20, -30]~[120, 90]|The second change is −30 divided by 120. These are hypothetical data.
Investment Portfolio Analysis||weights = np.array([0.25,0.75])\nchanges = np.array([4,8])\nweights @ changes|7.0~6.0~12.0|The weighted average is 0.25 × 4 + 0.75 × 8 in this arithmetic example.
Image Processing|RGB arrays often store colour channels on the last axis. Select one channel with an integer index. The selected axis then disappears.|img = np.zeros((4,5,3))\nimg[:,:,0].shape|(4, 5)~(4, 5, 1)~(3, 5)|An integer selects one plane. A slice such as 0:1 would retain the axis.
Image Processing Exercise II||pixels = np.array([5,240,255],dtype=float)\nnp.clip(pixels+20,0,255).tolist()|[25.0, 255.0, 255.0]~[25, 260, 275]~[5, 240, 255]|Floating-point addition avoids uint8 overflow before clipping brightness to the allowed range.
Signal Processing|A moving average smooths a sequence. Convolution with equal weights in valid mode uses only positions where the entire window fits.|x = np.array([2,4,8])\nnp.convolve(x,[0.5,0.5],mode="valid").tolist()|[3.0, 6.0]~[2, 4, 8]~[7.0]|The two adjacent means are (2 + 4) / 2 and (4 + 8) / 2.
Heart Rate Analysis||peak_seconds = np.array([0,1,2,3])\n60 / np.diff(peak_seconds).mean()|60.0~45.0~4.0|In this synthetic signal, four peaks define three one-second intervals. Sixty seconds divided by one second gives 60 cycles per minute.
`,'import numpy as np'));

export const pandas=section('pandas','Pandas','table','pandas',examples(String.raw`
Introduction to Pandas|A DataFrame is a labelled table. Each column can have a different type. shape returns the number of rows followed by the number of columns.|df = pd.DataFrame({"v":[2,5,7]})\ndf.shape|(3, 1)~(1, 3)~(3,)|Three entries belong to one column.
Sales Data Analysis||df = pd.DataFrame({"qty":[2,3],"price":[4,6]})\n(df.qty*df.price).sum()|26~50~10|Multiply each quantity by its own price before adding 8 and 18.
Pandas Series|A Series is a one-dimensional labelled array. Binary operations align by label, even if the order differs.|a = pd.Series([2,3],index=["x","y"])\nb = pd.Series([4,7],index=["y","x"])\n(a+b).loc["x"]|9~6~7|The values labelled x are 2 and 7.
Bug Tracker Analysis||bugs = pd.Series(["open","open","fixed"])\nbugs.value_counts()["open"]|2~1~3|value_counts counts occurrences for each distinct state.
DataFrame Basics|Selecting a single column by name produces a Series for unique labels. Passing a list of column names preserves a two-dimensional table.|df = pd.DataFrame({"a":[1,2],"b":[3,4]})\ndf[["a"]].shape|(2, 1)~(2,)~(1, 2)|The outer selection requests a one-column DataFrame.
Open Source Analytics||df = pd.DataFrame({"repo":["a","b","a"]})\ndf.repo.nunique()|2~3~1|The repeated repository a counts once.
DataFrame Operations|assign returns a DataFrame with added or replaced columns. Assign the result if you want to keep it.|df = pd.DataFrame({"x":[2,3]})\nout = df.assign(y=df.x*2)\nout.y.tolist()|[4, 6]~[2, 3]~[4, 9]|The expression doubles each x value.
Code Review Analytics||reviews = pd.Series([3,None,7])\nreviews.count()|2~3~10|count excludes the missing entry. size would include it.
DataFrame Indexing|loc selects by label and iloc by zero-based integer position. With ordered labels, a label slice includes the end label.|s = pd.Series([4,8,12],index=[1,2,3])\ns.loc[1:2].tolist()|[4, 8]~[8]~[4]|Labels 1 and 2 are both included.
GitHub Repository Analysis||stars = pd.Series([8,12,3],index=["a","b","c"])\nstars.idxmax()|'b'~12~1|idxmax returns the label of the first maximum.
DataFrame Filtering|A boolean mask selects matching rows. Combine conditions with & and parentheses for elementwise conjunction.|x = pd.Series([2,4,6,8])\nx[(x>2) & (x<=6)].tolist()|[4, 6]~[2, 4, 6]~[4, 6, 8]|Both comparisons must hold for each selected item.
Pull Request Analysis||pr = pd.DataFrame({"merged":[True,False,True],"hours":[2,9,4]})\npr.loc[pr.merged,"hours"].mean()|3.0~5.0~6.0|Only the merged rows contribute 2 and 4 hours.
Transforming Data|Vectorised string methods apply to each value. Chain them to normalise entries without explicit loops.|s = pd.Series([" Open ", "DONE"])\ns.str.strip().str.lower().tolist()|['open', 'done']~['Open', 'DONE']~[' open ', 'done']|First remove surrounding whitespace, then lowercase.
Data Cleaning Exercise||s = pd.Series([" a","a ","b"])\ns.str.strip().drop_duplicates().tolist()|['a', 'b']~['a', 'a', 'b']~[' a', 'a ', 'b']|Cleaning before deduplication makes the first two values identical.
DataFrame Grouping|groupby splits rows by a key. An aggregation such as sum returns one value per group. transform can broadcast group results back to rows.|df = pd.DataFrame({"k":["a","b","a"],"v":[1,2,3]})\ndf.groupby("k").v.sum()["a"]|4~6~2|The rows in group a contain 1 and 3.
Team Performance Analysis||df = pd.DataFrame({"team":["x","x","y"],"tasks":[2,6,9]})\ndf.groupby("team").tasks.mean()["x"]|4.0~8.0~9.0|The mean of the two x values is 4.
Merging DataFrames|An inner merge keeps matching keys. A left merge preserves all left rows and fills missing matches. Repeated keys can multiply rows.|a = pd.DataFrame({"id":[1,2]})\nb = pd.DataFrame({"id":[2,2,3]})\nlen(a.merge(b,on="id",how="left"))|3~2~4|Key 1 contributes an unmatched row and key 2 contributes two matches.
Project Dependencies Analysis||d = pd.DataFrame({"project":["x","x","y"],"lib":["a","b","a"]})\nd.groupby("lib").project.nunique()["a"]|2~1~3|Both x and y depend on a.
Reshaping Data|melt converts wide columns into variable and value rows. Keep identifier columns with id_vars.|d = pd.DataFrame({"id":[1,2],"Jan":[3,4],"Feb":[5,6]})\nlen(d.melt(id_vars="id"))|4~2~6|Two identifiers each produce one row for each of two months.
Sales Data Analysis II||d = pd.DataFrame({"shop":["a","a"],"month":[1,2],"v":[4,9]})\nd.pivot(index="shop", columns="month", values="v").shape|(1, 2)~(2, 1)~(2, 3)|One shop becomes the row and two months become columns.
Working With Dates|Parse date text with to_datetime. A Series of timestamps exposes calendar fields via the dt accessor.|s = pd.to_datetime(pd.Series(["2026-03-02"]))\ns.dt.month.iloc[0]|3~2~2026|The ISO date is in March.
User Activity Analysis||users = pd.Series(["a","b","a","c"])\nusers.duplicated().sum()|1~2~3|Only the later occurrence of a is flagged by default.
Code Review Analytics II||t = pd.Series([1,3,50])\nt.median()|3.0~18.0~50.0|The middle ordered value is less affected by the long review.
Bug Tracker Dashboard||d = pd.DataFrame({"state":["open","closed","open"],"urgent":[True,True,False]})\n((d.state=="open") & d.urgent).sum()|1~2~3|Only the first bug is both urgent and open.
User Activity Patterns||s = pd.Series(pd.to_datetime(["2026-01-01 09:00","2026-01-02 09:30"]))\ns.dt.hour.value_counts().loc[9]|2~1~9|Both timestamps fall in hour 9 on their respective days.
`,'import pandas as pd'));
export const plot=section('mpl','Matplotlib','chart','mpl',examples(String.raw`
Introduction to Matplotlib|A Figure is a canvas. An Axes is a plotting area within it. subplots creates both. Use Axes methods for explicit control over multiple plots.|fig, ax = plt.subplots()\nlen(fig.axes)|1~2~0|The default is one plotting area.
Your First Plots||fig, ax = plt.subplots()\nax.set_title("Visits")\nax.get_title()|'Visits'~'Title'~None|The Axes stores the title set on it.
Line Plots|plot connects points in input order. A single y sequence uses integer x positions beginning at zero.|fig, ax = plt.subplots()\nline, = ax.plot([8,3,5])\nline.get_xdata().tolist()|[0.0, 1.0, 2.0]~[1, 2, 3]~[8, 3, 5]|Without explicit x values the positions run from 0 to 2.
Line Plot Practice||fig, ax = plt.subplots()\nax.plot([1,2],[3,4])\nax.plot([1,2],[7,8])\nlen(ax.lines)|2~4~1|Each call here creates one line artist.
Scatter Plots|scatter plots individual x and y pairs. The size argument s is marker area in points squared. A collection holds the plotted offsets.|fig, ax = plt.subplots()\np = ax.scatter([1,2,3],[4,5,6])\nlen(p.get_offsets())|3~6~1|Three x-y pairs give three points.
Scatter Plot Practice||fig, ax = plt.subplots()\np = ax.scatter([4,8],[1,2],s=[10,40])\np.get_sizes().tolist()|[10, 40]~[4, 8]~[1, 2]|get_sizes reports marker areas, separate from coordinates.
Bar Plots|A bar chart compares categorical quantities using lengths. Use a meaningful baseline, typically zero for counts.|fig, ax = plt.subplots()\nb = ax.bar(["A","B"],[3,7])\nb[1].get_height()|7~3~2|Index 1 selects the second bar.
Bar Plot Practice||fig, ax = plt.subplots()\nb = ax.barh(["A","B"],[5,8])\nb[0].get_width()|5~8~2|For a horizontal bar, the magnitude is its width.
Histograms|A histogram counts numerical observations in intervals. Bins include their left edge and exclude the right except for the last interval, which includes both.|fig, ax = plt.subplots()\nn, edges, patches = ax.hist([0,1,2],bins=[0,1,2])\nn.tolist()|[1.0, 2.0]~[2, 1]~[1, 1]|The last interval contains both 1 and 2.
Histogram Practice||fig, ax = plt.subplots()\nn, edges, bars = ax.hist([1,1,4,5],bins=[0,2,4,6])\nn.tolist()|[2.0, 0.0, 2.0]~[2, 1, 1]~[1, 1, 2]|Two ones fall in the first interval and 4 and 5 in the last.
Subplots|Pass row and column counts to subplots. For multiple rows and columns it returns an array of Axes. squeeze=False always keeps two axes dimensions.|fig, axs = plt.subplots(2,3)\naxs.shape|(2, 3)~(3, 2)~(6,)|The grid has two rows and three columns.
Subplot Practice||fig, axs = plt.subplots(1,3,squeeze=False)\naxs.shape|(1, 3)~(3,)~(3, 1)|The singleton first dimension is retained.
Legends and Grids|Label artists to give the legend meaningful names. grid draws reference lines at tick positions. Choose lines that aid comparison.|fig, ax = plt.subplots()\nax.plot([1,2],label="Actual")\nax.grid(True)\nax.get_legend_handles_labels()[1]|['Actual']~['Grid']~[]|The labelled line contributes one entry. The grid does not supply a data label.
Legend and Grid Practice||fig, ax = plt.subplots()\nax.plot([1,2],label="A")\nax.plot([2,3],label="B")\nlen(ax.legend().get_texts())|2~1~4|Two labelled lines yield two legend entries.
Plot Styles|Line style, colour and marker are independent properties. Use more than colour alone to distinguish series.|fig, ax = plt.subplots()\nline, = ax.plot([2,5],linestyle="--",marker="o")\nline.get_linestyle()|'--'~'o'~'-'|The dashed stroke is -- and the marker is a circle.
Style Practice||fig, ax = plt.subplots()\nline, = ax.plot([1,4],linewidth=3)\nline.get_linewidth()|3.0~1.0~4.0|linewidth controls stroke thickness in points.
Plot Annotations|annotate places text near a point. xy names the target. xytext can move the label to avoid covering the data.|fig, ax = plt.subplots()\na = ax.annotate("Peak",xy=(2,9),xytext=(3,8))\na.xy|(2, 9)~(3, 8)~(9, 2)|xy remains the target regardless of where the text is placed.
Annotation Practice||fig, ax = plt.subplots()\na = ax.annotate("Start",xy=(0,1),xytext=(2,3))\na.get_position()|(2, 3)~(0, 1)~(1, 0)|get_position returns the location of the label, specified by xytext.
`,'import matplotlib.pyplot as plt'));
