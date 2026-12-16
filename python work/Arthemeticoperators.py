x = 10
y = 3
print(x + y)  # 13
print(x - y)  # 7
print(x * y)  # 30
print(x / y)  # 3.3333...
print(x % y)  # 1
print(x ** y)  # 1000
print(x // y)  # 3
#Operators
def Age_kids(age):
    if age>=18 and age<=65:
        print("You are ready for job")
    else:
        print("You are not ready for job")
Age_kids(20)
#Creating a list of squares for even numbers from 0 to 9
squares=[x**2 for x in range(10) if x%2==0]
print(squares)
#Ternary Operator
# Syntax: value_if_true if condition else value_if_false
x = 10
result = "Even" if x % 2 == 0 else "Odd"
print(result)  # Even
#Walrus Operator (Assignment Expression)
data=[1,2,3,4,5]
n=len(data)
if n>3:
    print("List is too long")
if(n:=len(data))>3:
    print("long")
#difference between = and ==
# = is the comparsion operator
# == is the assignment operator